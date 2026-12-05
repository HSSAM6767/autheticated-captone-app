const express = require("express");
const db = require("./database");
const crypto = require("crypto");
const { promisify } = require("util");

const app = express();
const PORT = 3000;
const scrypt = promisify(crypto.scrypt);

app.use(express.json());
app.use(express.static("public"));

const sessions = new Map();

function createToken() {
    return crypto.randomBytes(32).toString("hex");
}

async function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = await scrypt(password, salt, 64);
    return salt + ":" + hash.toString("hex");
}

async function verifyPassword(password, stored) {
    const [salt, original] = stored.split(":");
    const hash = await scrypt(password, salt, 64);
    return crypto.timingSafeEqual(
        Buffer.from(original, "hex"),
        hash
    );
}

// Create users table
db.run(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )
`);

// Add user_id to students table if missing
db.all("PRAGMA table_info(students)", [], (err, columns) => {
    if (err) return console.log(err);

    if (!columns.some(col => col.name === "user_id")) {
        db.run("ALTER TABLE students ADD COLUMN user_id INTEGER");
    }
});

// Register
app.post("/register", async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password || password.length < 6) {
        return res.status(400).json({
            message: "Enter valid details. Password needs 6 characters."
        });
    }

    const hashed = await hashPassword(password);

    db.run(
        "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
        [name, email, hashed],
        function(err) {
            if (err) {
                return res.status(400).json({
                    message: "Email already registered"
                });
            }

            res.json({ message: "Registration successful" });
        }
    );
});

// Login
app.post("/login", (req, res) => {
    const { email, password } = req.body;

    db.get(
        "SELECT * FROM users WHERE email = ?",
        [email],
        async (err, user) => {
            if (err || !user) {
                return res.status(401).json({
                    message: "Invalid email or password"
                });
            }

            const valid = await verifyPassword(
                password,
                user.password
            );

            if (!valid) {
                return res.status(401).json({
                    message: "Invalid email or password"
                });
            }

            const token = createToken();
            sessions.set(token, user.id);

            res.json({
                message: "Login successful",
                token
            });
        }
    );
});

// Authentication middleware
function authenticate(req, res, next) {
    const token = req.headers.authorization?.replace("Bearer ", "");
    const userId = sessions.get(token);

    if (!userId) {
        return res.status(401).json({
            message: "Please login first"
        });
    }

    req.userId = userId;
    next();
}

// View students
app.get("/students", authenticate, (req, res) => {
    db.all(
        "SELECT * FROM students WHERE user_id = ?",
        [req.userId],
        (err, rows) => {
            if (err) return res.status(500).json(err);
            res.json(rows);
        }
    );
});

// Add student
app.post("/students", authenticate, (req, res) => {
    const { name, email, department } = req.body;

    if (!name || !email || !department) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    db.run(
        `INSERT INTO students
        (name, email, department, user_id)
        VALUES (?, ?, ?, ?)`,
        [name, email, department, req.userId],
        function(err) {
            if (err) return res.status(500).json(err);
            res.json({ message: "Student added successfully" });
        }
    );
});

// Update student
app.put("/students/:id", authenticate, (req, res) => {
    const { name, email, department } = req.body;

    db.run(
        `UPDATE students
         SET name = ?, email = ?, department = ?
         WHERE id = ? AND user_id = ?`,
        [name, email, department, req.params.id, req.userId],
        function(err) {
            if (err) return res.status(500).json(err);
            res.json({ message: "Student updated successfully" });
        }
    );
});

// Delete student
app.delete("/students/:id", authenticate, (req, res) => {
    db.run(
        "DELETE FROM students WHERE id = ? AND user_id = ?",
        [req.params.id, req.userId],
        function(err) {
            if (err) return res.status(500).json(err);
            res.json({ message: "Student deleted successfully" });
        }
    );
});

// Logout
app.post("/logout", authenticate, (req, res) => {
    const token = req.headers.authorization.replace("Bearer ", "");
    sessions.delete(token);
    res.json({ message: "Logged out successfully" });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
