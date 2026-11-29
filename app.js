import express from "express";
import dotenv from "dotenv"
import mysql2 from "mysql2"
import session from "express-session"

dotenv.config();

const pool = mysql2.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT
}).promise();

// Valid meet options
const options = ["Conference", "Linkedin", "Referral", "other"]

// Make object
const app = express();

// Port num
const PORT = 3002;

// Enables static file serving
// Middle ware
app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'ejs')
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {maxAge: 1000 * 60 * 60}
}))

function requireLogin(req, res, next) {
  if (req.session.loggedIn) {
    next();
  } else {
    res.redirect("/login")
  }
}


app.get("/", (req, res) => {
  res.render("home");
});

app.get("/contact-form", (req, res) => {
  res.render("contactpage", {errors: [], contact: {}});
});

app.get("/admin", requireLogin, async (req, res) => {
  try {
  const [list] = await pool.query("SELECT * FROM contacts");
  res.render("admin", {list})
  } catch (error) {
    console.error("Database error: ", error) 
    res.status(500).send("Database error occured");
  }
})

app.get("/portfolio", (req, res) => {
  res.render("portfolio")
})

app.get("/login", (req, res) => {
  res.render("login", {error: null})
})

app.post("/confirm", async (req, res) => {
  const contact = req.body;
console.log(contact)
  const errors = [];

  if (contact.fname.trim() === "") errors.push("First Name cannot be empty");
  if (contact.lname.trim() === "") errors.push("Last name cannot be empty");
  if (!options.includes(contact.metOption)) errors.push("Met option cannot be empty");
  if (contact.mailingList && (contact.format !== "HTML" && contact.format !== "Text")) errors.push("Choose either HTML or Text as email format")
  if (errors.length > 0) return res.render("contactpage", {errors, contact})


  const statement = `INSERT INTO contacts (first_name, last_name, job_title, company_name, linkedin_url, email, meet_option, meet_option_other, message, mailing_list, format) VALUES 
                    (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

  const params = [
    contact.fname,
    contact.lname,
    contact.jtitle,
    contact["company-name"],
    contact.linkedinUrl,
    contact.email,
    contact.metOption,
    contact["other-option"],
    contact.message,
    contact.mailingList === undefined ? "off" : contact.mailingList,
    contact.format === undefined ? "" : contact.format,
  ]

  contact.timestamp = new Date();

  const [result] = await pool.execute(statement, params)

  res.render("confirm", {contact});
});

app.post("/login", (req, res) => {
  const userName = req.body.username;
  const password = req.body.password;

  if (userName === process.env.ADMIN_USER && password === process.env.ADMIN_PASSWORD) {
    req.session.loggedIn = true;

    res.redirect("/admin")
  } else {
    res.render("login", {error: "Invalid username or password"});
  }
})


app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
