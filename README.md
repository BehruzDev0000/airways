# Airways API

Backend for the UzAirways platform: flights, tickets, seats, airports, planes, hotels, car rentals, news, reviews and loyalty programs. Built with NestJS 11, Sequelize and PostgreSQL.

## Requirements

- Node.js 22
- PostgreSQL

## Setup

```bash
npm ci
cp .env.example .env   # if you have none, create .env with the variables below
npm run start:dev
```

The API listens on `PORT` (default `3000`) under the prefix `/api/v1`. Swagger UI is served at the root: `http://localhost:3000`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port, default 3000 |
| `NODE_ENV` | Environment name |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` | PostgreSQL connection |
| `JWT_SECRET`, `JWT_ACCESS_EXPIRES` | Access token signing and lifetime |
| `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES` | Refresh token signing and lifetime |
| `PASSWORD_SALT_ROUNDS` | bcrypt cost for password hashes |
| `SUPERADMIN_NAME`, `SUPERADMIN_USERNAME`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PHONE`, `SUPERADMIN_PASSWORD` | First superadmin account |
| `REQUEST_LOGS` | Set to `true` to log every request (morgan) |

## Modules

`auth`, `admins`, `workers`, `users`, `companies`, `countries`, `cities`, `airports`, `planes`, `classes`, `seats`, `flights`, `tickets`, `hotels`, `hotel-bookings`, `cars`, `car-rentals`, `loyalty-programs`, `reviews`, `news`. Each lives in `src/<module>` with its controller, service, DTOs and entity. Routes need a JWT and a role (`superadmin`, `admin`, `worker`, `user`).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run start:dev` | Run with file watching |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled build |
| `npm test` | Unit tests (Jest) |
| `npm run test:e2e` | End-to-end tests |
| `npm run lint` | ESLint (auto-fixes) |

## Deploy

Pushes to `main` run the `check` job (install, build, test) in `.github/workflows/main.yml`. When it passes, the `deploy` job connects over SSH, pulls, builds and restarts the server with pm2. It needs the repository secrets `HOST`, `USERNAME` and `SSH_PRIVATE_KEY`.
