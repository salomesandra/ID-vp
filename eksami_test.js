const express = require('express');
const dateTimeET = require('./src/dateTimeET');
const bodyparser = require('body-parser');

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
app.get('/test', async(req, res)=>{
	const dayNow = dateTimeET.day();
	const dateNow = dateTimeET.date(1);
	const timeNow = dateTimeET.time();
	let conn;
	try {
		//let sqlReq = 'SELECT filename, alttext FROM galleryphotos WHERE id=(SELECT MAX(id) FROM galleryphotos WHERE privacy=3 AND deleted IS NULL)';
		
		conn = await mysql.createConnection({
			host: process.env.DB_HOST, 
			user: process.env.DB_USER,
			password: process.env.DB_PASS,
			database: process.env.DB_NAME
		});
		const [result] = await conn.execute(sqlReq);
		}
		//console.log(result);
		res.render('index'/*, {
			dayNow: dayNow,
			dateNow: dateNow,
			timeNow: timeNow,
			dayPart: dayPart,
		}*/
		);
	}
	catch (err) {
		console.log('Viga: ' + err);
		res.render('index'/*, {dayNow: dayNow, dateNow: dateNow, timeNow: timeNow, dayPart: dayPart}*/);
	}
	finally {
		if(conn){}
		await conn.end();
	}
	
});



app.listen(5214);