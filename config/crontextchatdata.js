
let CronJob = require('cron').CronJob;
var TXChat      = require('./../app/Models/TaiXiu_chat');


module.exports = function () {
	var flag=true;
	new CronJob('*/20 * * * * *', function () {
		
		if (flag){
			TXChat.find({}, '_id', {sort:{'_id':-1}, skip:40}, function(errOld, oldChats) {
				if (!!oldChats && oldChats.length) {
					TXChat.deleteMany({_id:{$in:oldChats.map(function(chat){return chat._id;})}}).exec();
				}
			});
			TXChat.countDocuments({}).exec(function(err, total) {
				if (total < 40) {
					let added = 0;
					var lineReader = require('readline').createInterface({
						input: require('fs').createReadStream('./data/textchat.txt')
					});
					lineReader.on('line', function (line) {
						if(added < 40-total && line != null && line.trim() !== ""){
							added++;
							TXChat.create({'uid':'1123456789', 'name':"iloveyou", 'value':line});
						}
					});
				}
			});

			flag=false;
			console.log("------------------DONE CREATE COPY TEXT CHAT VAO BANG GAME-------------------");
		}
		
		// fs.readFile('./data/textchat.txt', 'utf8', (errjs, taixiujs) => {
		// 	//var taixiujs = JSON.parse(taixiujs);
		// 	console.log(taixiujs);
		// });
	}, null, true, 'Asia/Ho_Chi_Minh');
}
