import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { handleError } from 'src/utils/handle-error';
import { InjectModel } from '@nestjs/sequelize';
import { Flight } from 'src/flights/entities/flight.entity';
import { User } from 'src/users/entities/user.entity';
import { Seat } from 'src/seats/entities/seat.entity';
import { Class } from 'src/classes/entities/class.entity';
import { Ticket } from './entities/ticket.entity';
import { successResponse } from 'src/utils/success.response';
import { Plane } from 'src/planes/entities/plane.entity';
import { TransactionsService } from 'src/transactions/transactions.service';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

@Injectable()
export class TicketsService {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(Flight) private readonly flightModel:typeof Flight,
    @InjectModel(User) private readonly userModel:typeof User,
    @InjectModel(Seat) private readonly seatModel:typeof Seat,
    @InjectModel(Class) private readonly classModel:typeof Class,
    @InjectModel(Ticket) private readonly ticketModel:typeof Ticket,
    @InjectModel(Plane) private readonly planeModel: typeof Plane,
    private readonly transactionsService: TransactionsService,
  ){}
  async create(createTicketDto: CreateTicketDto) {
    try {
      return await this.sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
        const flight = await this.lockFlight(createTicketDto.flightId, transaction);
        const user = await this.userModel.findByPk(createTicketDto.userId, { transaction, lock: transaction.LOCK.NO_KEY_UPDATE });
        if (!user) {
          throw new NotFoundException('User not found');
        }
        const planeClass = await this.checkSeat(createTicketDto, flight, transaction);
        const ticketPrice = Number(planeClass.price) || 0;
        const userBalance = Number(user.balance) || 0;
        if (userBalance < ticketPrice) {
          throw new BadRequestException('Not enough balance');
        }
        await user.update({ balance: userBalance - ticketPrice }, { transaction });
        const ticket = await this.ticketModel.create({
          ...createTicketDto,
          price: ticketPrice,
        }, { transaction });
        await this.transactionsService.recordTransaction({
          userId: user.id,
          amount: ticketPrice,
          type: 'ticket',
          description: `Ticket purchase for flight ${flight.id}`,
        }, transaction);
        return successResponse(ticket, 201);
      });
    } catch (error) {
      handleError(error);
    }
  }

  async findAll() {
    try {
      const tickets=await this.ticketModel.findAll({
        include:{all:true}
      })
      return successResponse(tickets)
    } catch (error) {
      handleError(error)
    }
  }

  async findOne(id: number) {
    try {
      const ticket=await this.ticketModel.findOne({
        where:{id},
        include:{all:true}
      })
      if(!ticket){
        throw new NotFoundException('Ticket not found')
      }
      return successResponse(ticket)
    } catch (error) {
      handleError(error)
    }
  }

  async update(id: number, updateTicketDto: UpdateTicketDto) {
    try {
      return await this.sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (transaction) => {
        const flight = await this.lockFlight(updateTicketDto.flightId, transaction);
        const user = await this.userModel.findByPk(updateTicketDto.userId, { transaction });
        if (!user) {
          throw new NotFoundException('User not found');
        }
        const ticket = await this.ticketModel.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!ticket) {
          throw new NotFoundException('Ticket not found');
        }
        const planeClass = await this.checkSeat(updateTicketDto, flight, transaction, ticket.id);
        await ticket.update({ ...updateTicketDto, price: planeClass.price }, { transaction });
        return successResponse(ticket);
      });
    } catch (error) {
      handleError(error);
    }
  }

  private async lockFlight(flightId: number | undefined, transaction: Transaction) {
    // Serialize ticket creation and reassignment for the same destination flight.
    const flight = await this.flightModel.findByPk(flightId, { transaction, lock: transaction.LOCK.NO_KEY_UPDATE });
    if (!flight) {
      throw new NotFoundException('Flight not found');
    }
    return flight;
  }

  private async checkSeat(
    { seatsId, classId }: Pick<UpdateTicketDto, 'seatsId' | 'classId'>,
    flight: Flight,
    transaction: Transaction,
    ticketId?: number,
  ) {
    const seat = await this.seatModel.findByPk(seatsId, { transaction });
    if (!seat) {
      throw new NotFoundException('Seat not found');
    }
    if (seat.planeId !== flight.planeId) {
      throw new BadRequestException('Seat does not belong to the plane used for this flight');
    }
    const planeClass = await this.classModel.findByPk(classId, { transaction });
    if (!planeClass) {
      throw new NotFoundException('Class not found');
    }
    if (seat.classId && seat.classId !== planeClass.id) {
      throw new BadRequestException('Seat class does not match selected class');
    }
    const plane = await this.planeModel.findByPk(flight.planeId, { transaction });
    if (!plane) {
      throw new NotFoundException('Plane not found');
    }
    const where = { flightId: flight.id, ...(ticketId === undefined ? {} : { id: { [Op.ne]: ticketId } }) };
    const seatsTaken = await this.ticketModel.count({ where, transaction });
    if (seatsTaken >= plane.capacity) {
      throw new BadRequestException('No available seats for this flight');
    }
    const seatBooked = await this.ticketModel.findOne({ where: { ...where, seatsId: seat.id }, transaction });
    if (seatBooked) {
      throw new BadRequestException('Selected seat is already booked for this flight');
    }
    return planeClass;
  }

  async remove(id: number) {
    try {
      const ticket=await this.ticketModel.findOne({where:{id}})
      if(!ticket){
        throw new NotFoundException('Ticket not found')
      }
      const affected = await this.ticketModel.destroy({where:{id}})
      return successResponse({message:'Deleted successfully', affected})
    } catch (error) {
      handleError(error)
    }
  }
}




