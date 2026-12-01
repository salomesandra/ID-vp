const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const validator = require('validator');

//@desc page for uploading steps count
//@route GET /test
//@access public

const eksamitestUpload = (req, res) => {
	res.render('eksamitest'); //.ejs fail?
};

//@desc page for uploading steps count
//@route POST /test
//@access public

const eksamitestPost = async (req, res) => {
	let conn;
	const user_number = validator.escape(req.body.user_numberInput);
	const steps = validator.escape(req.body.stepsInput);
	const date = validator.escape(req.body.dateInput);

//kontrollime, kas kõik oluline on olemas:
	if(!user_number || !steps || !date){
		notice = 'Andmeid on puudu või miski pole korrektne!';
		return res.render('eksamitest', {notice: notice});
	}

//kas kuupäev on korrektne
	if(!validator.isDate(date)){
		notice = 'Valitud kuupäev pole korrektne!';
		return res.render('eksamitest', {notice: notice});
	}

	try {
		conn = await mysql.createConnection({
		host: process.env.DB_HOST, 
		user: process.env.DB_USER,
		password: process.env.DB_PASS,
		database: process.env.DB_NAME
		});
		
		/*kontrollin, kas selline kasutaja on juba äkki olemas:
		let sqlReq = 'SELECT id FROM users WHERE email = ?';
		const [users] = await conn.execute(sqlReq, [email]);
		if(users.length > 0){
			notice = 'Selline kasutaja on juba olemas!';
			return res.render('signup', {notice: notice});
		}*/
		
		sqlReq = 'INSERT INTO sammud (user_number, steps, date) VALUES (?,?,?)';
		const [stepresult] = await conn.execute(sqlReq, [
			user_number,
			steps,
			date
		]);
		
		const sqlReqVaade = `
				SELECT user_number,steps,date
				FROM sammud
				ORDER BY steps DESC
				`;
		
		res.render('eksamitest', {testList: sqlReqVaade});//{notice: 'Sammud on lisatud!'});
	}
	catch (err) {
		console.log('Viga: ' + err);
		res.render('eksamitest', {testList: sqlReqVaade});//{notice: 'Sammude lisamine ei õnnestunud!'});
	}
	finally {
		if(conn){
		await conn.end();
		}
	}
};


module.exports = {
	eksamitestUpload,
	eksamitestPost
};