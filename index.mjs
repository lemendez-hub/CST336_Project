import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));

app.use(express.urlencoded({extended:true}));

const pool = mysql.createPool({
    host: 'bmsyhziszmhf61g1.cbetxkdyhwsb.us-east-1.rds.amazonaws.com',
    user: 'ywfgntqm7rcozagf',
    password: 'n3w228pc50l133ej',
    database: 'b3tib0pdbvxrtoei',
    connectionLimit: 10,
    waitForConnections: true
});

//initialize this server app to use sessions
app.set('trust proxy', 1) // trust first proxy
app.use(session({
    secret: 'keyboard-cat',
    resave: false,
    saveUninitialized: true,
}));

//routes
app.get('/', isUserAuthenticated, (req, res) => {
  res.render('home.ejs');
  
});

app.get('/login', (req, res) => {
  res.render('login.ejs');
  
});

app.post('/login', async (req, res) => {

    //retrieving the entered (guessed)
    //username and password from the form
    let username = req.body.username;
    let password = req.body.password;

    //select the user that matches the username 
    //typed in the form
    let checkUserQuery = 
    `SELECT * FROM admin 
    WHERE username = ?`;

    let params = [username];
    let [ rows ] = await pool.query(checkUserQuery, params);

    //if no user is found, we know they
    //typed in the wrong username
    if (rows.length == 1
         && await bcrypt.compare(password, rows[0].password)) {    
        
        req.session.authenticated = true;
        req.session.role = 'admin';
        req.session.username = username;
        
        res.render('home.ejs');
    } else {
        res.render('login.ejs', {error : 'Bad.'});
    }



    //if they have the right username and password
    //then i'll let them see the home page
    //which is the only page that has a link 
    //to the quotes list
})

app.get('/newUser', (req, res) => {
    res.render('newUser.ejs');
})

app.post('/createUser', async (req, res) => {
    let username = req.body.username;
    let password = req.body.password;

    let createUserSql = `INSERT INTO admin (username, password) 
               VALUES (?, ?)`;

    let hashedPassword = await bcrypt.hash(password, 10);
    let params = [username, hashedPassword];

    const [rows] = await pool.query(createUserSql, params);

    res.redirect('/');

});

app.get('/quotesList', isUserAuthenticated, async (req, res) => {

    let query = 'SELECT * FROM quotes';
    const [rows] = await pool.query(query);
    console.log(rows);
    
    res.render('quotes.ejs', {quotes: rows});
    
});

app.post('/logout', isUserAuthenticated, async (req, res) => {
    //destroys the lockbox in locker thats assigned
    //to this user
    req.session.destroy(callback => {
        //callback is what happens after
        //redirect to the base route
        res.redirect('/');
    })
})

//middleware function
//that checks if you're authenticated
function isUserAuthenticated(req, res, next) {
    if (req.session.authenticated) {
        next();
    } else {
        res.redirect('/login');
    }
}

async function getQuoteById(quoteId) {
    console.log(quoteId);
    
    let singleQuoteQuery = 'SELECT * FROM quotes WHERE quoteId = ?';
    
    let params = [quoteId];
    
    const [rows] = await pool.query(singleQuoteQuery, params);
    
    console.log(rows);
    
    if (rows.length < 1) {
        return null;
    } else {
        return rows[0];
    }
}

async function getQuoteFormData() {
    let getAuthorsQuery = 'SELECT * FROM authors';
    
    const [rows] =  await pool.query(getAuthorsQuery);
    
    let formErrors = {};
    
    return {authors: rows};
}

async function getCategoryFormData() {
    let getCategoryQuery = 'SELECT DISTINCT category FROM quotes;';
    
    const [rows] =  await pool.query(getCategoryQuery);
    
    let formErrors = {};
    
    return {quotes: rows};
}

app.get('/newQuote', async (req, res) => {
    let formData = await getQuoteFormData();
    let formData2 = await getCategoryFormData();
    
    res.render('newQuote.ejs', {formData, formData2, formErrors: {}});
});

app.post('/insertQuote', async (req, res) => {
    let quote = req.body.quote;
    let authorId = req.body.authorId;
    
    let hasErrors = false;
    let errors = {};
    
    if (quote === '') {
        hasErrors = true;
        errors.quote = "Quote Cannot Be Empty";
    }
    
    if (hasErrors) {
        let formData = await getQuoteFormData();
        
        quoteFormData.formErrors = errors;
        
        res.render('newQuote.ejs', {formData, formErrors : errors});
    } else {
        let insertQuery = 'INSERT INTO quotes (quote, authorId) VALUES (?, ?)';
        
        let params = [quote, authorId];
        
        const [rows] = await pool.query(insertQuery, params);
        
        res.redirect('/quoteList');
    }
});

app.get('/editQuote', async (req, res) => {
    let quoteId = req.query.quoteId;
    let quoteObject = await getQuoteById(quoteId);
    
    if (quoteObject == null) {
        res.redirect('/quoteList');
    } else {
        let formData = await getQuoteFormData();
        let formObject = quoteObject;
        
        res.render('editQuote.ejs', {formData, formObject, formErrors: {}});
    }
});

app.get('/quoteList', async (req, res) => {
    let quotesQuery = 'SELECT * FROM quotes';
    
    const [rows] = await pool.query(quotesQuery);
    
    res.render('quoteList.ejs', {quotes: rows});
});

app.post('/updateQuote', async (req, res) => {
    let quote = req.body.quote;
    let authorId = req.body.authorId;
    let quoteId = req.body.quoteId;
    
    let errors = {};
    let hasErrors = false;
    
    if (quote === "") {
        errors.quote = 'Quote Cannot Be Empty';
        hasErrors = true;
    }
    
    if (hasErrors) {
        let quoteObject = getQuoteById(quoteId);
        let quoteFormData = getQuoteFormData();
        
        res.render({formObject: quoteObject, formData: quoteFormData, formErrors: errors});
    } else {
        let updateQuery = 'UPDATE quotes SET quote = ?, authorId = ? WHERE quoteId = ?';
        
        let params = [quote, authorId, quoteId];
        
        const [rows] = await pool.query(updateQuery, params);
        
        res.redirect('/quoteList');
    }
});

app.post('/deleteQuote', async (req, res) => {
    let quoteId = req.body.quoteId;
    
    let deleteQuery = 'DELETE FROM quotes WHERE quoteId = ?';
    
    let params = [quoteId];
    
    const [rows] = await pool.query(deleteQuery, params);
    
    res.redirect('/quoteList');
});

async function getAuthorById(authorId) {
    let singleAuthorQuery = 'SELECT * FROM authors WHERE authorId = ?';
    
    let params = [authorId];
    
    const [rows] = await pool.query(singleAuthorQuery, params);
    
    if (rows.length < 1) {
        return null;
    } else {
        return rows [0];
    }
}

async function getAuthorFormData() {
    let getAuthorsQuery = 'SELECT * FROM authors';
    
    const [rows] = await pool.query(getAuthorsQuery);
    
    let formErrors = {};
    
    return {authors: rows};
}

app.get('/newAuthor', async (req, res) => {
    res.render('newAuthor.ejs', {formObject: {}, formErrors: {}});
});

app.post('/newAuthor', async (req, res) => {
    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let gender = req.body.gender;
    let profession = req.body.profession;
    let country = req.body.country;
    let portrait = req.body.portrait;
    let biography = req.body.biography;
    
    let hasErrors = false;
    let errors = {};
    
    if (firstName === '') {
        errors.firstName = 'First Name Cannot Be Empty';
        hasErrors = true;
    }
    
    if (lastName === '') {
        errors.lastName = 'Last Name Cannot Be Empty';
        hasErrors = true;
    }
    
    if (dob && dod && dod <= dob) {
        errors.dod = 'Date Of Death Must Be After Date Of Birth';
        hasErrors = true;
    }
    
    if (hasErrors) {
        res.render('newAuthor.ejs', {formObject: req.body, formErrors: errors});
    } else {
        let authorsQuery = `INSERT INTO authors (firstName, lastName, dob, dod, gender, profession, country, portrait, biography) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        
        let params = [firstName, lastName, dob || null, dod || null, gender, profession, country, portrait, biography];
        
        const [rows] = await pool.query(authorsQuery, params);
        
        res.redirect('/newAuthor');
    }
});

app.get('/editAuthor', async (req, res) => {
    let authorId = req.query.authorId;
    let authorObject = await getAuthorById(authorId);
    
    if (authorObject == null) {
        res.redirect('/authorList');
    } else {
        let formData = await getAuthorFormData();
        let formObject = authorObject;
        
        res.render('editAuthor.ejs', {formData, formObject, formErrors: {}});
    }
});

app.get('/authorList', async (req, res) => {
    let authorsQuery = 'SELECT * FROM authors';
    
    const [rows] = await pool.query(authorsQuery);
    
    res.render('authorList.ejs', {authors: rows});
});

app.post('/updateAuthor', async (req, res) => {
    let authorId = req.body.authorId;
    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let gender = req.body.gender;
    let profession = req.body.profession;
    let country = req.body.country;
    let portrait = req.body.portrait;
    let biography = req.body.biography;
    
    let errors = {};
    let hasErrors = false;
    
    if (firstName === '') {
        errors.firstname = 'First Name Cannot Be Empty';
        hasErrors = true;
    }
    
    if (lastName === '') {
        errors.lastName = 'Last Name Cannot Be Empty';
        hasErrors = true;
    }
    
    if (dob && dod && dod <= dob) {
        errors.dod = 'Date Of Death Must Be After Date Of Birth';
        hasErrors = true;
    }
    
    if (hasErrors) {
        let authorObject = getAuthorById(authorId);
        let authorFormData = getAuthorFormData();
        
        res.render('editAuthor.ejs', {formObject: authorObject, formData: authorFormData, formErrors: errors});
    } else {
        let updateQuery = `UPDATE authors SET firstName = ?, lastName = ?, dob = ?, dod = ?, gender = ?, profession = ?, country = ?, portrait = ?, biography = ? WHERE authorId = ?`;
        
        let params = [firstName, lastName, dob || null, dod || null, gender, profession, country, portrait, biography, authorId];
        
        const [rows] = await pool.query(updateQuery, params);
        
        res.redirect('/authorList');
    }
});

app.post('/deleteAuthor', async (req, res) => {
    let authorId = req.body.authorId;
    
    let deleteQuery = 'DELETE FROM authors WHERE authorId = ?';
    
    let params = [authorId];
    
    const [rows] = await pool.query(deleteQuery, params);
    
    res.redirect('/authorList');
});

app.get("/dbTest", async (req, res) => {
    try {
        const [rows] = await pool.query("SELECT CURDATE()");
        
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        
        res.status(500).send("Database error!");
    }
});

app.listen(3000, () => {
    console.log("Express Server Running")
});