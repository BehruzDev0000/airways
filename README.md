# Airways Booking API

A NestJS REST API for managing airports, aircraft, flights, seats and tickets. It uses PostgreSQL through Sequelize. Swagger describes the endpoints and how to authenticate.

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
- To check ticket creation, use a development fixture with a flight, a seat on the assigned aircraft, a matching class and a user with enough balance. Submit a ticket in Swagger, then submit a second one for the same flight and seat. Expect the second request to report that the seat is already booked.

The sequential duplicate-seat check is implemented in [TicketsService](src/tickets/tickets.service.ts). Concurrent requests need a database-level guarantee and a dedicated integration test before the API can claim protection against double booking.

## Build and tests

```sh
npm run build
npm test
npm run test:e2e
```

Use a dedicated test database for checks that start the application.
