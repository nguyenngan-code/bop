
let xsmb = require('../../../../../Models/XoSo/mb/xsmb');
let fetchXSMB = require('../../../../../Cron/XSMB/XSMB');

let sendResult = function(client, result) {
	result = result._doc || result;
	client.red({xs:{mb:{kq:{date:result}}}});
}

module.exports = function(client, date) {
	if (!!date) {
		xsmb.findOne({date:date}, {}, function(err, result) {
			if (!!result) {
				sendResult(client, result);
			} else {
				fetchXSMB(function(resultFetch) {
					if (!!resultFetch && resultFetch.date === date) {
						sendResult(client, resultFetch);
					} else {
						client.red({xs:{mb:{kq:{date:null, notice:'Chưa có dữ liệu xổ số ngày này...'}}}});
					}
				});
			}
		});
	}
}
