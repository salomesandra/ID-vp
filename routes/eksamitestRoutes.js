const express = require('express');
const router = express.Router();

const {
	eksamitestUpload,
	eksamitestPost
	} = require('../controllers/eksamitestControllers');

router.route('/').get(eksamitestUpload);
router.route('/').post(eksamitestPost);


module.exports = router;