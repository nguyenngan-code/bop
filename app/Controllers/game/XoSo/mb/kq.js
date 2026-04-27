let xsmb = require('../../../../Models/XoSo/mb/xsmb');
let fetchXSMB = require('../../../../Cron/XSMB/XSMB');

let sendResult = function(client, data) {
	data = data._doc || data;
	delete data._id;
	client.red({XoSo:{kq:{mb:data}}});
}

module.exports = function(client, date){
	xsmb.findOne({date:date}, 'g1 g2 g3 g4 g5 g6 g7 gdb', function(err, data){
		if (!!data) {
			sendResult(client, data);
		} else {
			fetchXSMB(function(result) {
				if (!!result && result.date === date) {
					sendResult(client, result);
				} else {
					client.red({XoSo:{kq:{mb:null}}});
				}
			});
		}
	});
}
