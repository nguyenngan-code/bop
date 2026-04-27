let UserInfo = require('../../../../Models/UserInfo');
let xsmb = require('../../../../Models/XoSo/mb/xsmb');
let xsmb_cuoc = require('../../../../Models/XoSo/mb/xsmb_cuoc');
let numberPad = require('../../../../Helpers/Helpers').numberPad;

let configs = {
	'3cang': { digits: 3, max: 8, cost: 1000 },
	'4cang': { digits: 4, max: 6, cost: 1000 },
	dau: { digits: 1, max: 10, cost: 1000 },
	daude: { digits: 2, max: 10, cost: 1000 },
	de: { digits: 2, max: 10, cost: 1000 },
	degiai1: { digits: 2, max: 10, cost: 1000 },
	degiai7: { digits: 2, max: 10, cost: 4000 },
	duoi: { digits: 1, max: 10, cost: 1000 },
	lo2: { digits: 2, max: 10, cost: 23000 },
	lo21k: { digits: 2, max: 10, cost: 1000 },
	lo3: { digits: 3, max: 8, cost: 23000 },
	lo4: { digits: 4, max: 6, cost: 20000 },
	truot10: { digits: 2, exact: 10, cost: 1000 },
	truot4: { digits: 2, exact: 4, cost: 1000 },
	truot8: { digits: 2, exact: 8, cost: 1000 },
	xien2: { digits: 2, exact: 2, cost: 1000 },
	xien3: { digits: 2, exact: 3, cost: 1000 },
	xien4: { digits: 2, exact: 4, cost: 1000 }
};

let today = function() {
	let date = new Date();
	return numberPad(date.getDate(), 2) + '/' + numberPad(date.getMonth() + 1, 2) + '/' + date.getFullYear();
}

let notice = function(client, text) {
	client.red({ XoSo: { notice: text } });
}

let parseNumbers = function(raw, digits) {
	let pattern = new RegExp('^\\d{' + digits + '}$');
	let numbers = raw.split(',').map(function(item) {
		return item.trim();
	}).filter(function(item) {
		return pattern.test(item);
	});
	return [...new Set(numbers)];
}

module.exports = function(client, data, type) {
	let config = configs[type];
	if (!config || !data || typeof data.so !== 'string' || data.diem === void 0) {
		notice(client, 'Du lieu khong dung...');
		return;
	}

	let diem = Number(data.diem);
	if (!Number.isSafeInteger(diem) || diem <= 0 || diem >= 1000000) {
		notice(client, 'So diem toi da la 1.000.000');
		return;
	}

	let closeTime = new Date();
	closeTime.setHours(18, 0, 0, 0);
	if (new Date() >= closeTime) {
		notice(client, 'Thoi gian chon so da ket thuc, quay lai vao ngay mai...');
		return;
	}

	let res = parseNumbers(data.so, config.digits);
	if (res.length === 0) {
		notice(client, 'So chon khong hop le...');
		return;
	}

	if (config.exact && res.length !== config.exact) {
		notice(client, 'Ve cuoc yeu cau ' + config.exact + ' so khac nhau...');
		return;
	}

	if (config.max && res.length > config.max) {
		notice(client, '1 ve cuoc toi da ' + config.max + ' so...');
		return;
	}

	let stringTime = today();
	let tongTien = res.length * diem * config.cost;
	if (!Number.isSafeInteger(tongTien) || tongTien <= 0) {
		notice(client, 'Du lieu khong dung...');
		return;
	}

	xsmb.findOne({ date: stringTime, gdb: { $exists: true, $ne: '' } }, '_id', function(errXs, resultXs) {
		if (resultXs) {
			notice(client, 'Ket qua hom nay da co, khong the dat cuoc...');
			return;
		}

		UserInfo.findOneAndUpdate(
			{ id: client.UID, red: { $gte: tongTien } },
			{ $inc: { red: -tongTien } },
			{ new: true },
			function(err, users) {
				if (!users) {
					notice(client, 'So du khong kha dung...');
					return;
				}

				xsmb_cuoc.create({ name: client.profile.name, date: stringTime, type: type, so: res, diem: diem, cuoc: tongTien, time: new Date() }, function(errCreate) {
					if (errCreate) {
						UserInfo.updateOne({ id: client.UID }, { $inc: { red: tongTien } }).exec();
						notice(client, 'Cuoc that bai, tien da duoc hoan...');
						return;
					}

					client.red({ notice: { text: 'CUOC THANH CONG...', title: 'THANH CONG' }, user: { red: users.red } });
				});
			}
		);
	});
}
