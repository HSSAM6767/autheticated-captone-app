const API_URL = "";

// Register Function
async function register() {
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!name || !email || !password) {
        showMessage("Please fill all fields", "red");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        showMessage(data.message, "green");

    } catch (error) {
        showMessage(error.message || "Registration failed", "red");
    }
}

// Login Function
async function login() {
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
        showMessage("Please enter email and password", "red");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message);
        }

        localStorage.setItem("token", data.token);

        showMessage("Login successful!", "green");

    } catch (error) {
        showMessage(error.message || "Login failed", "red");
    }
}

// Display messages
function showMessage(message, color) {
    const messageBox = document.getElementById("message");
    messageBox.textContent = message;
    messageBox.style.color = color;
}
