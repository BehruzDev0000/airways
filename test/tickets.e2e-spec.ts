import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from 'src/app.module';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Airport } from 'src/airports/entities/airport.entity';
import { City } from 'src/cities/entities/city.entity';
import { Class } from 'src/classes/entities/class.entity';
import { FlightClass } from 'src/classes/enums/class.enum';
import { Company } from 'src/companies/entities/company.entity';
import { Airlines } from 'src/companies/enums/company.enum';
import { Country } from 'src/countries/entities/country.entity';
import { Citizenship } from 'src/enums/citizenship.enum';
import { Flight } from 'src/flights/entities/flight.entity';
import { FlightStatus } from 'src/flights/enums/flight.enum';
import { Plane } from 'src/planes/entities/plane.entity';
import { PlanesModel } from 'src/planes/enums/plane.enum';
import { Seat } from 'src/seats/entities/seat.entity';
import { Ticket } from 'src/tickets/entities/ticket.entity';
import { TicketStatus } from 'src/tickets/enums/ticket.enum';
import { Transaction } from 'src/transactions/entities/transaction.entity';
import { User } from 'src/users/entities/user.entity';

describe('Ticket booking (PostgreSQL e2e)', () => {
  let app: INestApplication | undefined;

  beforeAll(async () => {
    if (!process.env.DB_NAME?.endsWith('_test')) {
      throw new Error('Set DB_NAME to a disposable PostgreSQL database ending in _test.');
    }
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard).useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  }, 30_000);

  afterAll(async () => {
    await app?.close();
  });

  it('allows one of two simultaneous requests for the same seat and charges only the winner', async () => {
    const suffix = randomUUID();
    const [country] = await Country.findOrCreate({ where: { name: Citizenship.Uzbekistan } });
    const city = await City.create({ name: 'Test City', countryId: country.id });
    const departure = await Airport.create({ name: 'Test Departure', cityId: city.id, code: `A-${suffix}` });
    const arrival = await Airport.create({ name: 'Test Arrival', cityId: city.id, code: `B-${suffix}` });
    const company = await Company.create({ name: 'Test Airways', code: Airlines.UzbekistanAirways });
    const plane = await Plane.create({ companyId: company.id, model: PlanesModel.AirbusA320, capacity: 2 });
    const fare = await Class.create({ name: FlightClass.ECONOMY, price: 50 });
    const seat = await Seat.create({ planeId: plane.id, classId: fare.id, seatNumber: 1 });
    const flight = await Flight.create({
      planeId: plane.id, departureAirportId: departure.id, arrivalAirportId: arrival.id,
      departureTime: new Date('2030-01-01T10:00:00Z'), arrivalTime: new Date('2030-01-01T12:00:00Z'),
      status: FlightStatus.SCHEDULED,
    });
    const passengers = await User.bulkCreate(['one', 'two'].map((name) => ({
      name, surname: 'Passenger', age: 30, email: `${name}-${suffix}@example.test`,
      password: 'test-fixture', balance: 100, citizenship: Citizenship.Uzbekistan,
      passportNumber: `${name}-${suffix}`,
    })));

    const server = app!.getHttpServer();
    const bookings = await Promise.all(passengers.map((passenger) => request(server)
      .post('/api/v1/tickets')
      .send({
        flightId: flight.id, userId: passenger.id, seatsId: seat.id, classId: fare.id, status: TicketStatus.BOOKED,
      })));

    expect(bookings.map(({ status }) => status).sort()).toEqual([201, 400]);
    expect(bookings.find(({ status }) => status === 400)?.text).toContain('Selected seat is already booked');
    const tickets = await Ticket.findAll({ where: { flightId: flight.id, seatsId: seat.id } });
    expect(tickets).toHaveLength(1);
    const winnerId = tickets[0].userId;
    for (const passenger of passengers) {
      const reloaded = await passenger.reload();
      const charges = await Transaction.findAll({ where: { userId: passenger.id, type: 'ticket' } });
      if (passenger.id === winnerId) {
        expect(reloaded.balance).toBe(50);
        expect(charges).toHaveLength(1);
        expect(Number(charges[0].amount)).toBe(50);
      } else {
        expect(reloaded.balance).toBe(100);
        expect(charges).toHaveLength(0);
      }
    }
  });
});
