let CronJob = require('cron').CronJob;
let Helpers = require('../Helpers/Helpers');
let UserInfo = require('../Models/UserInfo');

let TaiXiu_User = require('../Models/TaiXiu_user');
let MiniPoker_User = require('../Models/miniPoker/miniPoker_users');
let BigBabol_User = require('../Models/BigBabol/BigBabol_users');
let VQRed_User = require('../Models/VuongQuocRed/VuongQuocRed_users');
let BauCua_User = require('../Models/BauCua/BauCua_user');
let Mini3Cay_User = require('../Models/Mini3Cay/Mini3Cay_user');
let CaoThap_User = require('../Models/CaoThap/CaoThap_user');
let AngryBirds_User = require('../Models/AngryBirds/AngryBirds_user');
let Candy_User = require('../Models/Candy/Candy_user');
let LongLan_User = require('../Models/LongLan/LongLan_user');
let XocXoc_User = require('../Models/XocXoc/XocXoc_user');

let commonModels = [MiniPoker_User, BigBabol_User, VQRed_User, BauCua_User, Mini3Cay_User, CaoThap_User, AngryBirds_User, Candy_User, LongLan_User, XocXoc_User];

let money = function(base, index) {
	return base - (index * 379000) + Math.floor(Math.random() * 99000);
}

let updateCommonTop = function(Model, uid, index) {
	let totall = money(95000000, index);
	let bet = money(260000000, index);
	let lost = money(80000000, index);
	let win = lost + totall;

	Model.updateOne(
		{ uid: uid },
		{
			$set: {
				bet: bet,
				win: win,
				lost: lost,
				totall: totall,
				time: new Date().getTime(),
				select: [100, 1000, 10000][index % 3]
			}
		},
		{ upsert: true }
	).exec();
}

let run = function() {
	UserInfo.find({ type: true }, 'id name', function(err, bots) {
		if (!bots || bots.length === 0) {
			return;
		}

		bots = Helpers.shuffle(bots).slice(0, 30);
		bots.forEach(function(bot, index) {
			let uid = bot.id;
			let txTotall = money(120000000, index);
			TaiXiu_User.updateOne(
				{ uid: uid },
				{
					$set: {
						tRedPlay: money(320000000, index),
						tWinRed: money(210000000, index),
						tLostRed: money(90000000, index),
						totall: txTotall,
						tLineWinRed: 3 + (index % 12),
						tLineLostRed: index % 4,
						tLineWinRedH: 1 + (index % 8),
						tLineLostRedH: index % 3
					}
				},
				{ upsert: true }
			).exec();

			commonModels.forEach(function(Model) {
				updateCommonTop(Model, uid, index);
			});
		});
	});
}

module.exports = function() {
	run();
	new CronJob('0 5 0 * * *', run, null, true, 'Asia/Ho_Chi_Minh');
}
