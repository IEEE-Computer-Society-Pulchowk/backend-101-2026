# API test commands (curl)

These work against every version of the server (in-memory, CSV, JSON, SQLite), because the routes are identical. The server runs at `http://localhost:3000`.

## Shell notes (read this first)

Every command is on **one line** and uses **double quotes with `\"` for the quotes inside JSON**. This exact text works unchanged in:

- Linux / macOS (bash, zsh)
- Windows **Command Prompt (cmd.exe)**
- Windows 10/11 with `curl.exe` installed (it ships with Windows)

**Windows PowerShell:** `curl` is an alias for `Invoke-WebRequest`, not real curl, and PowerShell mangles quotes. In PowerShell, replace `curl` with `curl.exe --%` and keep the rest of the line exactly as written. For example:

```
curl.exe --% -i -X POST "http://localhost:3000/users" -H "Content-Type: application/json" -d "{\"name\":\"Ben\",\"email\":\"ben@example.com\"}"
```

`--%` tells PowerShell to stop parsing and pass the rest of the line as-is. (It means you can't use PowerShell variables in that line.)

Flags used: `-i` shows the status code and headers, `-X` sets the HTTP method, `-H` sets a header, `-d` sends the body.

## IDs

The seed data has user `1` (Ari) and notes `1` and `2`. Records you create get an ID from `Date.now()`, a long number like `1765812345678`. The create response shows it. Replace `<USER_ID>` and `<NOTE_ID>` below with those values.

---

## Users

### List all users

```
curl.exe --% -i "http://localhost:3000/users"
```

### Get one user

```
curl.exe --% -i "http://localhost:3000/users/1"
```

### Create a user

```
curl.exe --% -i -X POST "http://localhost:3000/users" -H "Content-Type: application/json" -d "{\"name\":\"Ben\",\"email\":\"ben@example.com\"}"
```

### Update a user (name only)

```
curl.exe --% -i -X PATCH "http://localhost:3000/users/<USER_ID>" -H "Content-Type: application/json" -d "{\"name\":\"Benjamin\"}"
```

### Update a user (email)

```
curl.exe --% -i -X PATCH "http://localhost:3000/users/<USER_ID>" -H "Content-Type: application/json" -d "{\"email\":\"benjamin@example.com\"}"
```

### Get all notes of one user

```
curl.exe --% -i "http://localhost:3000/users/1/notes"
```

### Delete a user (also deletes their notes)

```
curl.exe --% -i -X DELETE "http://localhost:3000/users/<USER_ID>"
```

---

## Notes

### List all notes

```
curl.exe --% -i "http://localhost:3000/notes"
```

### List notes filtered by user

```
curl.exe --% -i "http://localhost:3000/notes?userId=1"
```

### Get one note

```
curl.exe --% -i "http://localhost:3000/notes/1"
```

### Create a note

```
curl.exe --% -i -X POST "http://localhost:3000/notes" -H "Content-Type: application/json" -d "{\"userId\":1,\"title\":\"Learn CSV\",\"content\":\"Rows, columns, and escaping\"}"
```

### Update a note (title and content)

```
curl.exe --% -i -X PATCH "http://localhost:3000/notes/<NOTE_ID>" -H "Content-Type: application/json" -d "{\"title\":\"Learn JSON\",\"content\":\"Objects and arrays\"}"
```

### Move a note to another user

```
curl.exe --% -i -X PATCH "http://localhost:3000/notes/<NOTE_ID>" -H "Content-Type: application/json" -d "{\"userId\":<USER_ID>}"
```

### Delete a note

```
curl.exe --% -i -X DELETE "http://localhost:3000/notes/<NOTE_ID>"
```

---

## Error cases (these show why validation matters)

### Duplicate email (expect 409)

```
curl.exe --% -i -X POST "http://localhost:3000/users" -H "Content-Type: application/json" -d "{\"name\":\"Ari Clone\",\"email\":\"ari@example.com\"}"
```

### Missing fields (expect 400)

```
curl.exe --% -i -X POST "http://localhost:3000/users" -H "Content-Type: application/json" -d "{\"name\":\"No Email\"}"
```

### Note for a user that does not exist (expect 400)

```
curl.exe --% -i -X POST "http://localhost:3000/notes" -H "Content-Type: application/json" -d "{\"userId\":999,\"title\":\"Orphan\",\"content\":\"Should be rejected\"}"
```

### User not found (expect 404)

```
curl.exe --% -i "http://localhost:3000/users/999"
```

### Note not found (expect 404)

```
curl.exe --% -i "http://localhost:3000/notes/999"
```

---

## Demo: delete a user and their notes

Run these in order, replacing `<USER_ID>` with the ID returned in step 1.

1. Create a user:

```
curl.exe --% -i -X POST "http://localhost:3000/users" -H "Content-Type: application/json" -d "{\"name\":\"Temp\",\"email\":\"temp@example.com\"}"
```

2. Give them a note:

```
curl.exe --% -i -X POST "http://localhost:3000/notes" -H "Content-Type: application/json" -d "{\"userId\":<USER_ID>,\"title\":\"Temp note\",\"content\":\"Will be deleted\"}"
```

3. Delete the user:

```
curl.exe --% -i -X DELETE "http://localhost:3000/users/<USER_ID>"
```

4. Confirm the note is gone (the array should no longer contain "Temp note"):

```
curl.exe --% -i "http://localhost:3000/notes"
```
