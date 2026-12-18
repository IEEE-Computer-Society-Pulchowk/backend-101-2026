# Day 5 — Commands and Quick Checks

These commands are for **Windows PowerShell** and should be run from the project root (`backend-101-2026`).

## Prepare the project

Use Node.js 22.13 or newer. Check the installed version and install the project dependencies:

```powershell
node --version
npm install
```

Create a local `.env` file only if you do not already have one:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Generate a random secret:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Put the generated value after `JWT_SECRET=` in `.env`. Keep `.env` local; do not commit or share the secret.

## Start the servers

The frontend and API run as two separate servers, so use two terminals from the project root.

In the first terminal, start the backend API on port 3000 and leave it open:

```powershell
npm run dev
```

In the second terminal, start the frontend on port 8000 and leave it open:

```powershell
npm run frontend
```

Open the app in a browser:

```text
http://localhost:8000
```

Register a new account, sign in, and try adding, editing, and deleting notes. Refresh while signed in to check session restoration, then sign out.

Stop each server with `Ctrl+C` in its terminal. The backend must stay running while you use the frontend.

## Optional API walkthrough

These PowerShell commands demonstrate the same flow without the browser. Run them in a **third** PowerShell terminal while the backend is running.

Register a uniquely named test account:

```powershell
$email = "day5-$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())@example.com"
$account = @{
  name = "Day 5 Student"
  email = $email
  password = "Workshop123!"
}
$accountJson = $account | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://localhost:3000/users" -Method Post -ContentType "application/json" -Body $accountJson
```

Sign in and keep the returned token in a request header:

```powershell
$credentials = @{
  email = $email
  password = "Workshop123!"
} | ConvertTo-Json -Compress
$login = Invoke-RestMethod -Uri "http://localhost:3000/auth/login" -Method Post -ContentType "application/json" -Body $credentials
$headers = @{ Authorization = "Bearer $($login.token)" }
```

List notes and create one:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/notes" -Headers $headers

$newNote = @{
  title = "Day 5 API test"
  content = "Created with an authenticated request."
} | ConvertTo-Json -Compress
$note = Invoke-RestMethod -Uri "http://localhost:3000/notes" -Method Post -Headers $headers -ContentType "application/json" -Body $newNote
$note
```

Update and delete the note. The create response includes its ID:

```powershell
$updatedNote = @{
  title = "Updated Day 5 API test"
  content = "PATCH uses the note ID from the create response."
} | ConvertTo-Json -Compress
Invoke-RestMethod -Uri "http://localhost:3000/notes/$($note.id)" -Method Patch -Headers $headers -ContentType "application/json" -Body $updatedNote
Invoke-RestMethod -Uri "http://localhost:3000/notes/$($note.id)" -Method Delete -Headers $headers
```

Confirm authentication is required by requesting notes without a token:

```powershell
try {
  Invoke-RestMethod -Uri "http://localhost:3000/notes" -ErrorAction Stop
} catch {
  [int]$_.Exception.Response.StatusCode
}
```

The command should print `401`.

## Troubleshooting

- **`JWT_SECRET must be set in the environment`:** check that `.env` exists in the project root and contains a non-empty `JWT_SECRET=...` line.
- **Port 3000 is already in use:** stop the other backend process or close its terminal, then rerun `npm run dev`.
- **Port 8000 is already in use:** stop the other frontend process or close its terminal, then rerun `npm run frontend`.
- **The browser reports a CORS or network error:** confirm the backend is running on port 3000 and that `app.use(cors())` is present in `server.js`.
- **Sign-in fails for the seed account:** the sample user does not have a password hash. Register a new account through the app first.
- **The browser shows an old version:** confirm both servers are running, then hard-refresh the page.
