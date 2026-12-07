require('dotenv').config(); // PEAB olema 1. rida!!

const express = require('express'); // Laeb Expressi veebiserveri raamistiku. Alati vajalik.
const bodyparser = require('body-parser'); // Forms lugemiseks (või express.urlencoded)
const session = require('express-session'); // Sisselogimine (ilma kontodeta kustuta ära)
const MySQLStore = require('express-mysql-session')(session); // Sessioonide salvestamine DB-sse
const mysql = require('mysql2/promise'); // Vajalik siin AINULT siis, kui teen SQL-i otse siin index.js failis, moodul andmebaasiga suhtlemiseks (koos async ehk ootamise osaga)

// Enda abifailid [SEOTUD: src/ kausta failid], muutujate nimed [SUVALINE]
const dateTimeET = require('./src/dateTimeET');
const vanasonad = require('./src/vanasonad');
const loginCheck = require('./src/checkLogin');

// Loob serveri rakenduse [SUVALINE]
const app = express();

// Andmebaasi seaded sessioonihalduri jaoks [SEOTUD: .env] (kustutan kui pole sisselogimist)
const options = {
	host: process.env.DB_HOST,
	port: 3306,
	user: process.env.DB_USER,
	password: process.env.DB_PASS,
	database: process.env.DB_NAME
};
const sessionStore = new MySQLStore(options);

// Käivitab sessioonid [SEOTUD: .env (SES_SECRET)] (kustuta, kui pole sisselogimist)
app.use(session({
	secret: process.env.SES_SECRET,
	saveUninitialized: false,
	resave: false,
	store: sessionStore,
	cookie: { maxAge: 1000 * 60 * 60 * 1 } // 1 tund
}));

// Teeb kasutajanime kättesaadavaks KÕIGIS .ejs failides [SEOTUD: signinControllers.js & *.ejs]
// res.locals sisse pandud muutujad on automaatselt kättesaadavad kõikides EJS failides, nii ei pea ma igasse res.render() funktsiooni käsitsi kasutaja nime kirjutama
app.use((req, res, next) => {
	res.locals.usersName = req.session.usersName || null;
	next(); // Kohustuslik! Lubab päringul edasi liikuda
});

//määrame renderdusmootori: EJS
app.set('view engine', 'ejs'); // [SEOTUD: views/ kaust]

//määrame avalikuna kasutatava kataloogi
app.use(express.static('Public'));

//määrame vormide sisu parsimise, kui false, siis ainult tekst
app.use(bodyparser.urlencoded({ extended: true })); // Pakib lahti POST-vormi tekstiväljad req.body sisse (PEAB olema enne ruutereid!)

//marsruudid
app.get('/', async (req, res) => {
	const dayNow = dateTimeET.day();
	const dateNow = dateTimeET.date(1);
	const timeNow = dateTimeET.time();
	const dayPart = dateTimeET.daypart();
	let conn;
	try {
		let sqlReq = 'SELECT filename, alttext FROM galleryphotos WHERE id=(SELECT MAX(id) FROM galleryphotos WHERE privacy=3 AND deleted IS NULL)'; // sqlReq == [SUVALINE]

		conn = await mysql.createConnection({
			host: process.env.DB_HOST,
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		const [result] = await conn.execute(sqlReq); // [result] == [SUVALINE] Nurksulud on kohustuslikud: mysql2 tagastab alati massiivi kujul [andmeread, tulbaInfo]

		let img = result[0] || null;

		// PARANDATUD: kontrollime enne, kas pilt üldse leiti (img && ...)
		if (img && img.alttext == '') {
			img.alttext = 'Uusim avalik foto, lisatud kell ' + timeNow;
		}
		// let img = result[0];
		// if (img.alttext == '') {
		// 	img.alttext = 'Uusim avalik foto, lisatud kell ' + timeNow
		// }

		// Vasakul olevad nimed [SEOTUD: views/index.ejs], paremal [SUVALINE]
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
		// siin oli enne 'img: {}', nüüd klapib try-plokiga ('image: null')
		res.render('index', { dayNow: dayNow, dateNow: dateNow, timeNow: timeNow, dayPart: dayPart, image: null });
	} finally {
		// PARANDATUD: conn.end() tõstetud if-ploki sisse
		if (conn) {
			await conn.end();
		}
	}
});

// Sisseloginud kasutaja avaleht [SEOTUD: signinControllers.js ('/home'), checkLogin.js, views/home.ejs]
app.get('/home', loginCheck.isLogin, async (req, res) => {
	let conn;
	try {
		// LEFT JOIN liidab uudisele pildi ja autori nime [SEOTUD: DB tabelid news, newsphotos, users]
		const sqlReq = `SELECT 
				news.news_title, news.news_text, news.created, 
				newsphotos.filename, newsphotos.alttext,
				users.firstname, users.lastname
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

		// 'frontNews' on [SEOTUD: views/home.ejs]
		res.render('home', { frontNews: latestNews });
	} catch (err) {
		console.log('Viga avalehe uudise laadimisel: ' + err);
		res.render('home', { frontNews: null });
	} finally {
		if (conn) {
			await conn.end();
		}
	}
});

// Väljalogimine [SEOTUD: lingiga '/logout' .ejs failides]
app.get('/logout', (req, res) => {
	req.session.destroy();
	res.redirect('/');
});

// Vanasõna ja koolitee lehed [SEOTUD: views/vanasona.ejs ja views/koolitee.ejs]
app.get('/vanasona', async (req, res) => {
	const data = await vanasonad.vanasonad();
	res.render('vanasona', { vanasonad: data });
});

app.get('/koolitee', (req, res) => {
	res.render('koolitee');
})

const eestiFilmRouter = require('./routes/eestifilmRoutes');
app.use('/eestifilm', eestiFilmRouter);

const visiitRouter = require('./routes/visiitRoutes');
app.use('/visiit', visiitRouter);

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

const signupRouter = require('./routes/signupRoutes');
app.use('/signup', signupRouter);

const signinRouter = require('./routes/signinRoutes');
app.use('/signin', signinRouter);

app.listen(5214);