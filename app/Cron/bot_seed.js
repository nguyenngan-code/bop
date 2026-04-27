let User = require('../Models/Users');
let UserInfo = require('../Models/UserInfo');
let Helpers = require('../Helpers/Helpers');

let TaiXiu_User = require('../Models/TaiXiu_user');
let MiniPoker_User = require('../Models/miniPoker/miniPoker_users');
let Bigbabol_User = require('../Models/BigBabol/BigBabol_users');
let VQRed_User = require('../Models/VuongQuocRed/VuongQuocRed_users');
let BauCua_User = require('../Models/BauCua/BauCua_user');
let Mini3Cay_User = require('../Models/Mini3Cay/Mini3Cay_user');
let CaoThap_User = require('../Models/CaoThap/CaoThap_user');
let AngryBirds_user = require('../Models/AngryBirds/AngryBirds_user');
let Candy_user = require('../Models/Candy/Candy_user');
let LongLan_user = require('../Models/LongLan/LongLan_user');
let XocXoc_user = require('../Models/XocXoc/XocXoc_user');
let MegaJP_user = require('../Models/MegaJP/MegaJP_user');

let firstNames = ['anh', 'bao', 'binh', 'cuong', 'dang', 'dinh', 'duc', 'duy', 'gia', 'hai', 'hoang', 'hung', 'huy', 'khanh', 'khoa', 'lam', 'long', 'manh', 'minh', 'nam', 'ngoc', 'nhat', 'phat', 'phong', 'phu', 'quan', 'quang', 'son', 'tai', 'tam', 'tan', 'thanh', 'thien', 'trung', 'tuan', 'viet'];
let lastNames = ['an', 'bao', 'binh', 'chau', 'dat', 'dong', 'duong', 'giang', 'hai', 'hao', 'hieu', 'hoa', 'huy', 'khang', 'khoi', 'lam', 'linh', 'loc', 'long', 'minh', 'nguyen', 'phong', 'phu', 'phuc', 'quan', 'quang', 'son', 'tai', 'tam', 'thang', 'thanh', 'thinh', 'tien', 'tri', 'vinh', 'vu'];
let gameModels = [TaiXiu_User, MiniPoker_User, Bigbabol_User, VQRed_User, BauCua_User, Mini3Cay_User, CaoThap_User, AngryBirds_user, Candy_user, LongLan_user, XocXoc_user, MegaJP_user];

let buildNames = function(limit) {
	let names = [];
	firstNames.forEach(function(first) {
		lastNames.forEach(function(last) {
			if (names.length < limit) {
				names.push(first + last + (names.length % 10));
			}
		});
	});
	return names;
}

let ensureGameProfiles = function(uid) {
	gameModels.forEach(function(Model) {
		Model.updateOne({ uid: uid }, { $setOnInsert: { uid: uid } }, { upsert: true }).exec();
	});
}

module.exports = function(limit) {
	let password = '@demo54321';
	let passwordHash = Helpers.generateHash(password);
	let names = buildNames(limit || 500);

	names.forEach(function(name) {
		let username = name + '_bot';
		User.findOne({ 'local.username': username }, '_id local.regDate', function(err, check) {
			if (check) {
				let uid = check._id.toString();
				UserInfo.updateOne(
					{ id: uid },
					{ $setOnInsert: { id: uid, name: name, joinedOn: check.local.regDate || new Date(), type: true } },
					{ upsert: true }
				).exec(function() {
					ensureGameProfiles(uid);
				});
				return;
			}

			User.create({ 'local.username': username, 'local.password': passwordHash, 'local.regDate': new Date() }, function(errCreate, user) {
				if (!user) {
					return;
				}
				let uid = user._id.toString();
				UserInfo.updateOne(
					{ id: uid },
					{ $setOnInsert: { id: uid, name: name, joinedOn: user.local.regDate || new Date(), type: true } },
					{ upsert: true }
				).exec(function() {
					ensureGameProfiles(uid);
				});
			});
		});
	});
}
