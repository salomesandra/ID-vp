const express = require('express');
const dateTimeET = require('./src/dateTimeET');
const vanasonad = require('./src/vanasonad');
const bodyparser = require('body-parser');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const loginCheck = require('./src/checkLogin');

//moodul andmebaasiga suhtlemiseks (koos async ehk ootamise osaga)
const mysql = require('mysql2/promise');
const {read} = require('fs');
//moodul .env keskkonnamuutujate lugemiseks
require('dotenv').config();

//käivitan funktsiooni express() ja annan nimeks app
const app = express();

const options = {
	host: process.env.DB_HOST,
	port: 3306,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};

const sessionStore = new MySQLStore(options);

//võtan kasutusele sessioonihalduri
app.use(session({secret: 
process.env.SES_SECRET, 
saveUninitialized: false, 
resave: false, 
store: sessionStore,
cookie: {
	maxAge: 1000 * 60 * 60 * 1
	}
}));

 //res.locals sisse pandud muutujad on automaatselt kättesaadavad kõikides EJS failides, nii ei pea ma igasse res.render() funktsiooni käsitsi kasutaja nime kirjutama
app.use((req, res, next) => {
    res.locals.usersName = req.session.usersName || null;
    next();
});

//määrame renderdusmootori: EJS
app.set('view engine', 'ejs');

//määrame avalikuna kasutatava kataloogi
app.use(express.static('Public'));

//määrame vormide sisu parsimise, kui false, siis ainult tekst
app.use(bodyparser.urlencoded({extended: true}));

//marsruudid
app.get('/', async(req, res)=>{
	const dayNow = dateTimeET.day();
	const dateNow = dateTimeET.date(1);
	const timeNow = dateTimeET.time();
	const dayPart = dateTimeET.daypart();
	let conn;
	try {
		let sqlReq = 'SELECT filename, alttext FROM galleryphotos WHERE id=(SELECT MAX(id) FROM galleryphotos WHERE privacy=3 AND deleted IS NULL)';

		conn = await mysql.createConnection({
			host: process.env.DB_HOST, 
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		const [result] = await conn.execute(sqlReq);
		let img = result[0];
		if (img.alttext == '') {
			img.alttext = 'Uusim avalik foto, lisatud kell ' + timeNow
		}
		//console.log(result);
		res.render('index', {
			dayNow: dayNow,
			dateNow: dateNow,
			timeNow: timeNow,
			dayPart: dayPart,
			image: img
		});
	}
	catch (err) {
		console.log('Viga: ' + err);
		res.render('index', {dayNow: dayNow, dateNow: dateNow, timeNow: timeNow, dayPart: dayPart, img: {} });
	}
	finally {
		if(conn){}
		await conn.end();
	}
	
});


//sisseloginud kasutajate avaleht
app.get('/home', loginCheck.isLogin, async(req, res) => {
	let conn;
	try {
		const sqlReq = `SELECT 
				news.news_title, 
				news.news_text, 
				news.created, 
				newsphotos.filename, 
				newsphotos.alttext,
				users.firstname,
				users.lastname
			FROM news 
			LEFT JOIN newsphotos ON news.newsphotos_id = newsphotos.id 
			LEFT JOIN users ON news.user_id = users.id
			WHERE news.expire_date >= CURDATE() AND news.deleted IS NULL 
			ORDER BY news.id DESC 
			LIMIT 1`;

		conn = await mysql.createConnection({
			host: process.env.DB_HOST, 
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});

		const [result] = await conn.execute(sqlReq);

		let latestNews = result[0] || null;
		if (latestNews) {
			latestNews.created = new Date(latestNews.created).toLocaleDateString('et-EE');
		}

		res.render('home', { frontNews: latestNews });
	} catch (err) {
		console.log('Viga avalehe uudise laadimisel: ' + err);
		res.render('home', { frontNews: null });
	}
	finally {
		if(conn){
		await conn.end();
	}
}
});

//väljalogimine
app.get('/logout', (req, res) => {
	//hävitame sessiooni
	req.session.destroy();
	res.redirect('/');
});


app.get('/vanasona', async (req, res)=>{
	const data = await vanasonad.vanasonad();
	res.render('vanasona', { vanasonad: data });
});

app.get('/koolitee', async (req, res)=>{
	res.render('koolitee');
});

//Eesti filmi marsruudid 
const eestiFilmRouter = require('./routes/eestifilmRoutes');
app.use('/eestifilm', eestiFilmRouter);

const visiitRouter = require('./routes/visiitRoutes');
app.use('/visiit', visiitRouter);

//galeriipiltide üleslaadimine
const galleryPhotoUploadRouter = require('./routes/galleryPhotoUploadRoutes');
app.use('/galleryPhotoUpload', galleryPhotoUploadRouter);

const fotoGaleriiRouter = require('./routes/fotoGaleriiRoutes');
app.use('/fotogalerii', fotoGaleriiRouter);

const privaatGaleriiRouter = require('./routes/privaatGaleriiRoutes');
app.use('/privaatgalerii', privaatGaleriiRouter);

const addnewsRouter = require('./routes/addnewsRoutes');
app.use('/addnews', addnewsRouter);

const readnewsRouter = require('./routes/readnewsRoutes');
app.use('/readnews', readnewsRouter);

//Kasutajakonto loomine
const signupRouter = require('./routes/signupRoutes');
app.use('/signup', signupRouter);

//Sisselogimine
const signinRouter = require('./routes/signinRoutes');
app.use('/signin', signinRouter);

//Sisselogimine
const eksamitestRouter = require('./routes/eksamitestRoutes');
app.use('/test', eksamitestRouter);



app.listen(5214);