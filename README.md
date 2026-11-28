# Airways Booking API

A NestJS REST API for managing airports, aircraft, flights, seats and tickets. It uses PostgreSQL through Sequelize. Swagger describes the endpoints and how to authenticate.

The API also has modules for users, staff, hotels and hotel bookings, car rentals, loyalty programs, reviews and news. Each domain module lives under `src/`. Protected routes use bearer tokens and apply role checks where required.

## Run locally

1. Install Node.js 22 and start a local PostgreSQL instance. Create an empty database and a local user with permission to create tables.
2. Create an `.env` file in the repository root. Set these values to match your local database.

   ```dotenv
   NODE_ENV=development
   PORT=3000
   DB_HOST=127.0.0.1
   DB_PORT=5432
   DB_USER=airways
   DB_PASS=replace-with-your-local-password
   DB_NAME=airways
   ```

3. Install dependencies and start the API.

   ```sh
   npm ci
   npm run start:dev
   ```

Open Swagger at [localhost:3000](http://localhost:3000). API routes use the `/api/v1` prefix. The development configuration synchronizes models with PostgreSQL on startup. Use a dedicated local database.

## Try the API

- Sign in with a fixture account in Swagger. Use **Authorize** to set its bearer token.
- Try `GET /api/v1/flights` or `GET /api/v1/flights/search`. The search accepts `departureAirport` and `arrivalAirport` as IDs or airport codes.
- To check ticket creation, sign in as an admin or superadmin and use a development fixture with a flight, a seat on the assigned aircraft, a matching class and a user with enough balance. Submit a ticket in Swagger, then submit a second one for the same flight and seat. Expect the second request to report that the seat is already booked.

[TicketsService](src/tickets/tickets.service.ts) locks the destination flight row while creating or reassigning a ticket. A purchase writes the ticket, balance and transaction record in one PostgreSQL transaction.

## Build and tests

```sh
npm run build
npm run test:e2e -- --runInBand
```

For the [booking integration test](test/tickets.e2e-spec.ts), point the database settings at a disposable PostgreSQL database with a name ending in `_test`. The test creates its own fixtures and checks that two simultaneous requests for one seat produce a single ticket and a single charge.
