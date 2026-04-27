
let Helpers = require('../Helpers/Helpers');
let UserInfo = require('../Models/UserInfo');
let TXPhien = require('../Models/TaiXiu_phien');
let TXCuoc = require('../Models/TaiXiu_cuoc');
let TaiXiu_User = require('../Models/TaiXiu_user');
let TXCuocOne = require('../Models/TaiXiu_one');
let TopVip = require('../Models/VipPoint/TopVip');
let TXBotChat = require('../Models/TaiXiu_bot_chat');



// Hũ game
let HU_game = require('../Models/HU');
let bot = require('./taixiu/bot');
let botList = [];
let botListChat = [];
let botHu = require('./bot_hu');
let botTemp = [];
let io = null;
let gameLoop = null;
let _tops = [];
let botBetTarget = 0;
let botBetTotal = 0;
let randomBotBetTarget = function () {
	return Math.floor((700000000 + Math.random() * 700000000) / 1000) * 1000;
}
let nextBotBet = function () {
	let remain = botBetTarget - botBetTotal;
	if (remain <= 0) {
		return 0;
	}

	let slots = Math.max(1, botList.length);
	let base = remain / slots;
	let amount = Math.floor(base * (0.65 + Math.random() * 0.7));
	amount = Math.max(10000, Math.floor(amount / 1000) * 1000);

	if (slots <= 1 || amount > remain) {
		amount = remain;
	}
	return Math.floor(amount / 1000) * 1000;
}
let refreshBotList = function (callback) {
	UserInfo.find({ type: true }, 'id name', function (err, list) {
		if (err || !list || !list.length) {
			io.listBot = [];
			callback && callback(io.listBot);
			return;
		}

		io.listBot = list.map(function (user) {
			user = user._doc;
			delete user._id;
			return user;
		});
		callback && callback(io.listBot);
	});
}
let incTopVip = function (name, vip) {
	TopVip.updateOne(
		{ name: name },
		{ $inc: { vip: vip } },
		{ upsert: true }
	).exec(function (err) {
		if (err) {
			console.log('TopVip update failed:', err.message);
		}
	});
}
function getIndex(arr, name) {
	for (let i = 0; i < arr.length; i++) {
		if (arr[i]['name'] == name) {
			return i + 1;
		}
	}
	return 0;
}
let topUser = function () {
	TaiXiu_User.find({ 'totall': { $gt: 0 } }, 'totall uid', { sort: { totall: -1 }, limit: 10 }, function (err, results) {
		Promise.all(results.map(function (obj) {
			return new Promise(function (resolve, reject) {
				UserInfo.findOne({ 'id': obj.uid }, function (error, result2) {
					resolve({ name: !!result2 ? result2.name : '' }); //thieu bet
				})
			})
		}))
			.then(function (result) {
				_tops = result;
				io.top = _tops;

			});
	});
}
let botchatRun = function () {
	let time = 0;
	let timeChat = 0;

	let botChat = setInterval(function () {
		/* let _time = 10000 * parseFloat((Math.random() * (0.9 - 0.3) + 0.5).toFixed(4));// */
		/* if(time == 0 || (Date.now() - time) >= _time){ */
		botListChat = Helpers.shuffle(botListChat);
		if (botListChat.length > 100) {
			botListChat.shift();
		}
		if (botListChat.length > 0) {

			TXBotChat.aggregate([
				{ $sample: { size: 1 } }
			]).exec(function (err, chatText) {
				let dataBot = {};

				if (Math.floor(Math.random() * 100) < 15) {
					if (io.listTop && Array.isArray(io.listTop) && io.listTop.length > 0) {
						// io.listTop is a valid array and has elements, use it
						dataBot = io.listTop[Math.floor(Math.random() * io.listTop.length)];
					} else {
						// io.listTop is either undefined, not an array, or empty, use botListChat[0]
						dataBot = botListChat[0];
					}
				} else {
					// Probability didn't trigger, use botListChat[0]
					dataBot = botListChat[0];
				}

				chatText = Helpers.shuffle(chatText);
				if (dataBot && chatText && chatText.length > 0) {

					let top = getIndex(io.listTop, dataBot.name);

					Object.values(io.users).forEach(function (users) {
						users.forEach(function (client) {
							var content = { taixiu: { chat: { message: { user: dataBot.name, value: chatText[0].Content, top: top } } } };
							client.red(content);
						});
					});
				}
			});
		}
	}, 500);

	return botChat;
};
let init = function (obj) {
	io = obj;
	io.listBot = [];
	refreshBotList();

	io.taixiu = {
		taixiu: {
			red_player_tai: 0,
			red_player_xiu: 0,
			red_tai: 0,
			red_xiu: 0,
		}
	};

	io.taixiuAdmin = {
		taixiu: {
			red_player_tai: 0,
			red_player_xiu: 0,
			red_tai: 0,
			red_xiu: 0,
		},
		list: []
	};
	topUser();
	playGame();
	botchatRun();
}

TXPhien.findOne({}, 'id', { sort: { 'id': -1 } }, function (err, last) {
	if (!!last) {
		io.TaiXiu_phien = last.id + 1;
	}
})

let truChietKhau = function (bet, phe) {
	return bet - Math.ceil(bet * phe / 100);
}

let TopHu = function () {
	HU_game.find({}, 'game type red bet toX balans x').exec(function (err, data) {
		if (data.length) {
			let result = data.map(function (obj) {
				obj = obj._doc;
				delete obj._id;
				return obj;
			});
			let temp_data = {
				TopHu: {
					mini_poker: result.filter(function (mini_poker) {
						return (mini_poker.game === 'minipoker')
					}),
					big_babol: result.filter(function (big_babol) {
						return (big_babol.game === 'bigbabol')
					}),
					vq_red: result.filter(function (vq_red) {
						return (vq_red.game === 'vuongquocred')
					}),
					caothap: result.filter(function (caothap) {
						return (caothap.game === 'caothap')
					}),
					arb: result.filter(function (arb) {
						return (arb.game === 'arb')
					}),
					candy: result.filter(function (candy) {
						return (candy.game === 'candy')
					}),
					long: result.filter(function (long) {
						return (long.game === 'long')
					}),
					zeus: result.filter(function (zeus) {
						return (zeus.game === 'Zeus')
					}),
					megaj: result.filter(function (megaj) {
						return (megaj.game === 'megaj')
					})
				}
			};
			io.broadcast(temp_data);
		}
	});
}

let setTaiXiu_user = function (phien, dice) {
	TXCuocOne.find({ phien: phien }, {}, function (err, list) {
		if (list.length !== 0) {
			Promise.all(list.map(function (obj) {
				let action = new Promise((resolve, reject) => {
					TaiXiu_User.findOne({ uid: obj.uid }, function (error, data) {
						if (!!data) {
							let bet_thua = obj.bet - obj.tralai;
							let bet = obj.win ? obj.betwin + obj.bet : bet_thua;
							let update = {};
							if (bet_thua >= 10000) {
								update = {
									tLineWinRed: obj.win && data.tLineWinRed < data.tLineWinRedH + 1 ? data.tLineWinRedH + 1 : data.tLineWinRed,
									tLineLostRed: !obj.win && data.tLineLostRed < data.tLineLostRedH + 1 ? data.tLineLostRedH + 1 : data.tLineLostRed,
									tLineWinRedH: obj.win ? data.tLineWinRedH + 1 : 0,
									tLineLostRedH: obj.win ? 0 : data.tLineLostRedH + 1,
									last: phien,
								};
								if (obj.win) {
									if (data.tLineWinRedH == 0) {
										update.first = phien;
									}
								} else {
									if (data.tLineLostRedH == 0) {
										update.first = phien;
									}
								}
							}

							!!Object.entries(update).length && TaiXiu_User.updateOne({ uid: obj.uid }, { $set: update }).exec();

							if (void 0 !== io.users[obj.uid]) {
								io.users[obj.uid].forEach(function (client) {
									client.red({ taixiu: { status: { win: obj.win, select: obj.select, bet: bet } } });
								});
							}
							resolve({ uid: obj.uid, betwin: obj.betwin });
						} else {
							resolve(null);
						}
					});
				});
				return action;
			}))
				.then(values => {
					values = values.filter(function (obj) {
						return obj !== null && obj.betwin > 10000;
					});
					if (values.length) {
						values.sort(function (a, b) {
							return b.betwin - a.betwin;
						});
						values = values.slice(0, 10);
						values = Helpers.shuffle(values);
						Promise.all(values.map(function (obj) {
							let action = new Promise((resolve, reject) => {
								UserInfo.findOne({ id: obj.uid }, 'name', function (err, users) {
									resolve({ users: users.name, bet: obj.betwin, game: 'Tài Xỉu' });
								});
							});
							return action;
						}))
							.then(result => {
								io.sendInHome({ news: { a: result } });
							});
					}
				})
		}
	});
}

let thongtin_thanhtoan = function (game_id, dice = false) {
	if (dice) {
		let TaiXiu_red_tong_tai = 0;
		let TaiXiu_red_tong_xiu = 0;

		let vipConfig = Helpers.getConfig('topVip');

		TXCuoc.find({ phien: game_id }, null, { sort: { '_id': -1 } }, function (err, list) {
			if (list.length) {
				list.forEach(function (objL) {
					if (objL.select === true) {           // Tổng Red Tài
						TaiXiu_red_tong_tai += objL.bet;
					} else if (objL.select === false) {  // Tổng Red Xỉu
						TaiXiu_red_tong_xiu += objL.bet;
					}
				});
				let TaiXiu_tong_red_lech = 0;
				let TaiXiu_red_lech_tai = 0;
				TaiXiu_red_tong_tai = null;
				TaiXiu_red_tong_xiu = null;
				Promise.all(list.map(function (obj) {
					let oneUpdate = {};
					let winH = false;
					let betH = 0;
					if (obj.select === true) { // Tổng Red Tài
						let win = dice > 10 ? true : false;
						if (TaiXiu_red_lech_tai && TaiXiu_tong_red_lech > 0) {
							if (TaiXiu_tong_red_lech >= obj.bet) {
								// Trả lại hoàn toàn
								TaiXiu_tong_red_lech -= obj.bet
								// trả lại hoàn toàn
								obj.thanhtoan = true;
								obj.win = win;
								obj.tralai = obj.bet;
								obj.save();

								!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { red: obj.bet } }).exec();
								return TXCuocOne.updateOne({ uid: obj.uid, phien: game_id }, { $set: { win: win }, $inc: { tralai: obj.bet } }).exec();
							} else {
								// Trả lại 1 phần
								let betPlay = obj.bet - TaiXiu_tong_red_lech;
								let betwinP = 0;

								obj.thanhtoan = true;
								obj.win = win;
								obj.tralai = TaiXiu_tong_red_lech;
								TaiXiu_tong_red_lech = 0;

								if (win) {
									// Thắng nhưng bị trừ tiền trả lại
									// cộng tiền thắng
									betwinP = truChietKhau(betPlay, 2);
									obj.betwin = betwinP;
									let redUpdate = obj.bet + betwinP;
									!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: betwinP, red: redUpdate, redPlay: betPlay, redWin: betwinP } }).exec();
									TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: betwinP, tWinRed: betwinP, tRedPlay: betPlay } }).exec();

									if (!!vipConfig && vipConfig.status === true) {
										incTopVip(obj.name, betPlay);
									}
								} else {
									!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: -betPlay, red: obj.tralai, redPlay: betPlay, redLost: betPlay } }).exec();
									TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: -betPlay, tLostRed: betPlay, tRedPlay: betPlay } }).exec();
								}
								obj.save();
								return TXCuocOne.updateOne({ uid: obj.uid, phien: game_id }, { $set: { win: win }, $inc: { tralai: obj.tralai, betwin: betwinP } }).exec();
							}
						} else {
							if (win) {
								// cộng tiền thắng hoàn toàn
								let betwin = truChietKhau(obj.bet, 2);
								obj.thanhtoan = true;
								obj.win = true;
								obj.betwin = betwin;
								obj.save();

								if (!!vipConfig && vipConfig.status === true) {
									incTopVip(obj.name, obj.bet);
								}

								let redUpdate = obj.bet + betwin;
								!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: betwin, red: redUpdate, redWin: betwin, redPlay: obj.bet } }).exec();
								TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: betwin, tWinRed: betwin, tRedPlay: obj.bet } }).exec();
								return TXCuocOne.updateOne({ uid: obj.uid, phien: game_id }, { $set: { win: true }, $inc: { betwin: betwin } }).exec();
							} else {
								obj.thanhtoan = true;
								obj.save();

								!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: -obj.bet, redLost: obj.bet, redPlay: obj.bet } }).exec();
								TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: -obj.bet, tLostRed: obj.bet, tRedPlay: obj.bet } }).exec();
							}
						}
					} else if (obj.select === false) { // Tổng Red Xỉu
						let win = dice > 10 ? false : true;
						if (!TaiXiu_red_lech_tai && TaiXiu_tong_red_lech > 0) {
							if (TaiXiu_tong_red_lech >= obj.bet) {
								// Trả lại hoàn toàn
								TaiXiu_tong_red_lech -= obj.bet
								// trả lại hoàn toàn
								obj.thanhtoan = true;
								obj.win = win;
								obj.tralai = obj.bet;
								obj.save();

								!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { red: obj.bet } }).exec();
								return TXCuocOne.updateOne({ uid: obj.uid, phien: game_id }, { $set: { win: win }, $inc: { tralai: obj.bet } }).exec();
							} else {
								// Trả lại 1 phần
								let betPlay = obj.bet - TaiXiu_tong_red_lech;
								let betwinP = 0;

								obj.thanhtoan = true;
								obj.win = win;
								obj.tralai = TaiXiu_tong_red_lech;
								TaiXiu_tong_red_lech = 0;

								if (win) {
									// Thắng nhưng bị trừ tiền trả lại
									// cộng tiền thắng
									betwinP = truChietKhau(betPlay, 2);
									obj.betwin = betwinP;
									let redUpdate = obj.bet + betwinP;
									!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: betwinP, red: redUpdate, redPlay: betPlay, redWin: betwinP } }).exec();
									TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: betwinP, tWinRed: betwinP, tRedPlay: betPlay } }).exec();

									if (!!vipConfig && vipConfig.status === true) {
										incTopVip(obj.name, betPlay);
									}
								} else {
									!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: -betPlay, red: obj.tralai, redPlay: betPlay, redLost: betPlay } }).exec();
									TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: -betPlay, tLostRed: betPlay, tRedPlay: betPlay } }).exec();
								}
								obj.save();
								return TXCuocOne.updateOne({ uid: obj.uid, phien: game_id }, { $set: { win: win }, $inc: { tralai: obj.tralai, betwin: betwinP } }).exec();
							}
						} else {
							if (win) {
								// cộng tiền thắng hoàn toàn
								let betwin = truChietKhau(obj.bet, 2);
								obj.thanhtoan = true;
								obj.win = true;
								obj.betwin = betwin;
								obj.save();

								if (!!vipConfig && vipConfig.status === true) {
									incTopVip(obj.name, obj.bet);
								}

								let redUpdate = obj.bet + betwin;
								!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: betwin, red: redUpdate, redWin: betwin, redPlay: obj.bet } }).exec();
								TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: betwin, tWinRed: betwin, tRedPlay: obj.bet } }).exec();
								return TXCuocOne.updateOne({ uid: obj.uid, phien: game_id }, { $set: { win: true }, $inc: { betwin: betwin } }).exec();
							} else {
								obj.thanhtoan = true;
								obj.save();

								!obj.bot && UserInfo.updateOne({ id: obj.uid }, { $inc: { totall: -obj.bet, redLost: obj.bet, redPlay: obj.bet } }).exec();
								TaiXiu_User.updateOne({ uid: obj.uid }, { $inc: { totall: -obj.bet, tLostRed: obj.bet, tRedPlay: obj.bet } }).exec();
							}
						}
					}
					return 1;
				}))
					.then(function (resultUpdate) {
						playGame();
						setTaiXiu_user(game_id, dice);
						TaiXiu_tong_red_lech = null;
						TaiXiu_red_lech_tai = null;
						vipConfig = null;
					});
			} else if (dice) {
				playGame();
				vipConfig = null;
			}
		});
	} else {
		// Users
		let home = { taixiu: { taixiu: { red_tai: io.taixiu.taixiu.red_tai, red_xiu: io.taixiu.taixiu.red_xiu } } };

		Object.values(io.users).forEach(function (users) {
			users.forEach(function (client) {
				if (client.gameEvent !== void 0 && client.gameEvent.viewTaiXiu !== void 0 && client.gameEvent.viewTaiXiu) {
					client.red({ taixiu: io.taixiu });
				} else if (client.scene == 'home') {
					client.red(home);
				}
				client = null;
			});
			users = null;

		});

		// Admin
		Object.values(io.admins).forEach(function (admin) {
			admin.forEach(function (client) {
				if (client.gameEvent !== void 0 && client.gameEvent.viewTaiXiu !== void 0 && client.gameEvent.viewTaiXiu) {
					client.red({ taixiu: io.taixiuAdmin });
				}
				client = null;
			});
			admin = null;
		});

		// Khách
		if (!(io.TaiXiu_time % 10)) {
			io.sendAllClient(home);
		}
	}
}

let playGame = function () {
	io.TaiXiu_time = 75;//; 77;
	gameLoop = setInterval(function () {
		if (!(io.TaiXiu_time % 5)) {
			// Hũ
			TopHu();
		}
		io.TaiXiu_time--;
		if (io.TaiXiu_time == 5) {

			// Users
			let home;
			if (io.taixiu.taixiu.red_tai > io.taixiu.taixiu.red_xiu) {
				io.taixiu.taixiu.red_tai = io.taixiu.taixiu.red_xiu;
				home = { taixiu: { taixiu: { red_tai: io.taixiu.taixiu.red_tai, red_xiu: io.taixiu.taixiu.red_xiu }, err: 'Đang cân cửa' } };
			} else {
				io.taixiu.taixiu.red_xiu = io.taixiu.taixiu.red_tai;
				home = { taixiu: { taixiu: { red_tai: io.taixiu.taixiu.red_tai, red_xiu: io.taixiu.taixiu.red_xiu }, err: 'Đang cân cửa' } };
			}

			Object.values(io.users).forEach(function (users) {
				users.forEach(function (client) {
					if (client.gameEvent !== void 0 && client.gameEvent.viewTaiXiu !== void 0 && client.gameEvent.viewTaiXiu) {
						client.red(home);
					} else if (client.scene == 'home') {
						client.red(home);
					}
				});
			});
		}
		if (io.TaiXiu_time <= 60) {
			if (io.TaiXiu_time < 0) {
				clearInterval(gameLoop);
				io.TaiXiu_time = 0;

				let taixiujs = Helpers.getData('taixiu');
				if (!!taixiujs) {
					let dice1 = parseInt(taixiujs.dice1 == 0 ? Math.floor(Math.random() * 6) + 1 : taixiujs.dice1);
					let dice2 = parseInt(taixiujs.dice2 == 0 ? Math.floor(Math.random() * 6) + 1 : taixiujs.dice2);
					let dice3 = parseInt(taixiujs.dice3 == 0 ? Math.floor(Math.random() * 6) + 1 : taixiujs.dice3);

					taixiujs.dice1 = 0;
					taixiujs.dice2 = 0;
					taixiujs.dice3 = 0;
					taixiujs.uid = '';
					taixiujs.rights = 2;

					Helpers.setData('taixiu', taixiujs);

					TXPhien.create({ 'dice1': dice1, 'dice2': dice2, 'dice3': dice3, 'time': new Date() }, function (err, create) {
						if (!!create) {
							io.TaiXiu_phien = create.id + 1;
							thongtin_thanhtoan(create.id, dice1 + dice2 + dice3);
							io.sendAllUser({ taixiu: { finish: { dices: [create.dice1, create.dice2, create.dice3], phien: create.id } } });

							Object.values(io.admins).forEach(function (admin) {
								admin.forEach(function (client) {
									client.red({ taixiu: { finish: { dices: [create.dice1, create.dice2, create.dice3], phien: create.id } } });
									client = null;
								});
								admin = null;
							});
							dice1 = null;
							dice2 = null;
							dice3 = null;
						}
					});
				}
				io.taixiu = {
					taixiu: {
						red_player_tai: 0,
						red_player_xiu: 0,
						red_tai: 0,
						red_xiu: 0,
					}
				};
				io.taixiuAdmin = {
					taixiu: {
						red_player_tai: 0,
						red_player_xiu: 0,
						red_tai: 0,
						red_xiu: 0,
					},
					list: []
				};
				topUser();
				let taixiucf = Helpers.getConfig('taixiu');
				refreshBotList(function (listBot) {
					if (!!taixiucf && taixiucf.bot && !!listBot && listBot.length > 0) {
					// lấy danh sách tài khoản bot
					botTemp = [...listBot];
					botList = [...listBot];

					let maxBot = (botList.length * 100 / 100) >> 0;
					botList = Helpers.shuffle(botList); // tráo
					botList = botList.slice(0, maxBot);
					botListChat = botTemp;
					botBetTarget = randomBotBetTarget();
					botBetTotal = 0;
					maxBot = null;
					} else {
					botTemp = [];
					botList = [];
					botListChat = [];
					botBetTarget = 0;
					botBetTotal = 0;
					}
				});
			} else {
				thongtin_thanhtoan(io.TaiXiu_phien);
				if (!!botList.length && io.TaiXiu_time > 5) {
					let userCuoc = Math.max(1, Math.ceil(botList.length / Math.max(1, io.TaiXiu_time - 5)));
					userCuoc += (Math.random() * 3) >> 0;
					let iH = 0;
					for (iH = 0; iH < userCuoc; iH++) {
						let dataT = botList.shift();
						if (!!dataT) {
							let betAmount = nextBotBet();
							if (betAmount > 0) {
								bot.tx(dataT, io, betAmount);
								botBetTotal += betAmount;
							}
						}
						dataT = null;
					}
				}
			}
		}
		botHu(io, botTemp);
	}, 1000);
	return gameLoop;
}

module.exports = init;
