const Helpers = require('../../Helpers/Helpers');
const xsmb = require('../../Models/XoSo/mb/xsmb');
const request = require('request');
const jsdom = require('jsdom');
const { JSDOM } = jsdom;

let check = function(text) {
	text = (text || '').trim();
	return !!text ? text : '';
}

let saveResult = function(result, callback) {
	if (!result || !result.date || !result.gdb || !result.g1) {
		callback && callback(null);
		return;
	}

	xsmb.updateOne(
		{ date: result.date },
		{
			$set: {
				gdb: result.gdb,
				g1: result.g1,
				g2: result.g2,
				g3: result.g3,
				g4: result.g4,
				g5: result.g5,
				g6: result.g6,
				g7: result.g7
			}
		},
		{ upsert: true }
	).exec(function(err) {
		if (err) {
			console.log('XSMB auto update failed:', err.message);
			callback && callback(null);
		} else {
			callback && callback(result);
		}
	});
}

let parseXosoMe = function(body) {
	let data = JSON.parse(body);
	if (!data || !data.data || !data.data.content) {
		return null;
	}

	let content = data.data.content;
	if (content.length <= 100) {
		return null;
	}

	let dom = new JSDOM(`<!DOCTYPE html>` + content);
	let title = dom.window.document.querySelector('h2');
	if (!title) {
		return null;
	}

	let date = title.textContent.match(/[0-9]{1,2}-[0-9]{1,2}-[0-9]{4}/);
	if (!date || !date.length) {
		return null;
	}
	date = date[0].split('-');
	date = Helpers.numberPad(date[0], 2) + '/' + Helpers.numberPad(date[1], 2) + '/' + date[2];

	let number = dom.window.document.getElementsByClassName('number');
	if (!number || number.length < 27) {
		return null;
	}

	return {
		date: date,
		gdb: check(number[0].textContent),
		g1: check(number[1].textContent),
		g2: [check(number[2].textContent), check(number[3].textContent)],
		g3: [check(number[4].textContent), check(number[5].textContent), check(number[6].textContent), check(number[7].textContent), check(number[8].textContent), check(number[9].textContent)],
		g4: [check(number[10].textContent), check(number[11].textContent), check(number[12].textContent), check(number[13].textContent)],
		g5: [check(number[14].textContent), check(number[15].textContent), check(number[16].textContent), check(number[17].textContent), check(number[18].textContent), check(number[19].textContent)],
		g6: [check(number[20].textContent), check(number[21].textContent), check(number[22].textContent)],
		g7: [check(number[23].textContent), check(number[24].textContent), check(number[25].textContent), check(number[26].textContent)]
	};
}

let takeNumbers = function(text, label, count, length) {
	let pattern = new RegExp(label + '\\s*((?:\\d{' + length + '}\\s*){' + count + '})', 'i');
	let match = text.match(pattern);
	if (!match) {
		return [];
	}

	let numbers = match[1].match(new RegExp('\\d{' + length + '}', 'g'));
	return numbers || [];
}

let parseXskt = function(body) {
	let dom = new JSDOM(body);
	let text = dom.window.document.body.textContent.replace(/\s+/g, ' ');
	let date = text.match(/Xổ số Miền Bắc ngày\s+([0-9]{1,2})\/([0-9]{1,2})(?:\/([0-9]{4}))?/i);
	if (!date) {
		return null;
	}

	let year = date[3] || new Date().getFullYear();
	let result = {
		date: Helpers.numberPad(date[1], 2) + '/' + Helpers.numberPad(date[2], 2) + '/' + year,
		gdb: (text.match(/ĐB\s*(\d{5})/i) || [])[1],
		g1: (text.match(/G1\s*(\d{5})/i) || [])[1],
		g2: takeNumbers(text, 'G2', 2, 5),
		g3: takeNumbers(text, 'G3', 6, 5),
		g4: takeNumbers(text, 'G4', 4, 4),
		g5: takeNumbers(text, 'G5', 6, 4),
		g6: takeNumbers(text, 'G6', 3, 3),
		g7: takeNumbers(text, 'G7', 4, 2)
	};

	if (!result.gdb || !result.g1 || result.g2.length !== 2 || result.g3.length !== 6 || result.g4.length !== 4 || result.g5.length !== 6 || result.g6.length !== 3 || result.g7.length !== 4) {
		return null;
	}

	return result;
}

let fetchXosoMe = function(callback) {
	request.post({
		url: 'https://xoso.me/ajax/see-more-result',
		form: {
			page: 1,
			province_id: 'mb'
		}
	}, function(err, httpResponse, body) {
		if (err || !body) {
			callback(null);
			return;
		}

		try {
			callback(parseXosoMe(body));
		} catch (e) {
			callback(null);
		}
	});
}

let fetchXskt = function(callback) {
	request.get({
		url: 'https://xskt.com.vn/xsmb',
		headers: {
			'User-Agent': 'Mozilla/5.0'
		}
	}, function(err, httpResponse, body) {
		if (err || !body) {
			callback(null);
			return;
		}

		try {
			callback(parseXskt(body));
		} catch (e) {
			callback(null);
		}
	});
}

module.exports = function(callback) {
	fetchXosoMe(function(result) {
		if (result) {
			saveResult(result, callback);
		} else {
			fetchXskt(function(resultFallback) {
				if (!resultFallback) {
					console.log('XSMB auto update failed: no source returned valid data');
					callback && callback(null);
					return;
				}
				saveResult(resultFallback, callback);
			});
		}
	});
}
