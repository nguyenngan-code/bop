
var Bank_history = require('../../../Models/Bank/Bank_history');
var UserInfo     = require('../../../Models/UserInfo');
var OTP          = require('../../../Models/OTP');
var Phone        = require('../../../Models/Phone');
var validator    = require('validator');

module.exports = function(client, data){
	if (!!data.bank && !!data.number && !!data.name && !!data.rut && !!data.otp) {
		if (!validator.isLength(data.bank, {min: 4, max: 17})) {
			client.red({notice: {title:'LỖI', text: 'Ngân hàng không hợp lệ...'}});
		}else if (!validator.isLength(data.number, {min: 8, max: 17})) {
			client.red({notice: {title:'LỖI', text: 'Số tài khoản không hợp lệ...'}});
		}else if (!validator.isLength(data.name, {min: 8, max: 32})) {
			client.red({notice: {title:'LỖI', text: 'Ngân hàng không hợp lệ...'}});
		}else if (!validator.isLength(data.rut, {min: 4, max: 17})) {
			client.red({notice: {title:'LỖI', text: 'Số tiền không hợp lệ...'}});
		}/* else if (!validator.isLength(data.otp, {min: 4, max: 8})) {
			client.red({notice: {title:'LỖI', text: 'Mã OTP không đúng...'}});
		} */else {
			Phone.findOne({uid: client.UID}, {}, function(err1, dPhone){
				UserInfo.findOne({'id':client.UID}, 'red veryphone', function(err3, dU){
					if (dU) {
						if (!dU.veryphone) {
							client.red({notice:{title:'THÔNG BÁO', text:'Chức năng chỉ dành cho tài khoản đã XÁC THỰC.', button:{text:'XÁC THỰC', type:'reg_otp'}}});
						}else{
							var rut = data.rut>>0;
							if (rut < 200000) {
								client.red({notice:{title:'THẤT BẠI', text:'Rút tối thiểu là 200.000 GO!'}});
							}else{
								if (dU.red >= rut) {
									Bank_history.create({uid:client.UID, bank:data.bank, number:data.number, name:data.name, money:rut, type:1, time:new Date()});
									UserInfo.updateOne({id:client.UID}, {$inc:{'red':-rut}}).exec();
									client.red({notice:{title:'THÀNH CÔNG', text:'Đã gửi yêu cầu rút tiền.!'}, user:{red:dU.red-rut}});
								}else{
									client.red({notice:{title:'THẤT BẠI', text:'Sô dư không khả dụng.!'}});
								}
							}
						}
					}
				});
			});
		}
	}/* else{
		client.red({notice:{title:'LỖI', text:'Nhập đầy đủ các thông tin.!'}});
	} */
}
