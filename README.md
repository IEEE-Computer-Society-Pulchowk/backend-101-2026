# backend-101-2026
A hands-on workshop introducing backend development with Node.js, Express.js, REST APIs, and SQLite. Learn to build functional backend APIs, manage data, and integrate your backend with a frontend.

## Day 5 notes frontend

The project includes a beginner-friendly notes interface. The frontend runs at `http://localhost:8000` and the API at `http://localhost:3000`; the API uses CORS to allow the frontend origin.

1. Copy `.env.example` to `.env`.
2. Set `JWT_SECRET` to a long random value.
3. Install dependencies with `npm install`.
4. Start the backend with `npm run dev`.
5. Start the frontend with `npm run frontend` in a second terminal.
6. Open `http://localhost:8000`, register an account, sign in, and add, edit, or delete notes.

See the [Day 5 lesson note](./day5-note.md) for the copy-ready frontend code and the [Day 5 commands](./commands.md) for setup and API checks.
