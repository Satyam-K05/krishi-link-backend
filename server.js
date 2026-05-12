const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// MongoDB Atlas Connection
const MONGO_URL = 'mongodb+srv://satyam:9575@cluster0.nrnofgn.mongodb.net/?appName=Cluster0';
mongoose.connect(MONGO_URL).then(() => console.log("🔥 MongoDB Connected!")).catch(err => console.log(err));

// ==========================================
// 1. 🔥 SABHI SCHEMAS (Koi missing nahi)
// ==========================================

const UserSchema = new mongoose.Schema({ 
  phone: String, 
  role: { type: String, default: 'Buyer' },
  otp: String,
  otpExpires: Date
});
const User = mongoose.model('User', UserSchema);

const CropSchema = new mongoose.Schema({ 
    name: String, 
    price: Number, 
    farmerName: String, 
    phone: String, 
    location: String, 
    image: String, 
    description: String,
    totalStock: Number // 🔥 Naya: Total kitna maal hai
});
const Crop = mongoose.model('Crop', CropSchema);

const OrderSchema = new mongoose.Schema({
    buyerPhone: String, 
    sellerPhone: String, 
    cropName: String, 
    totalAmount: Number,
    status: { type: String, default: 'Confirmed' }, 
    createdAt: { type: Date, default: Date.now }
});
const Order = mongoose.model('Order', OrderSchema);


// ==========================================
// 2. 🔥 SABHI APIs (OTP se lekar Stock tak)
// ==========================================

// --- AUTH & OTP APIs (Jo pichli baar miss hui thi) ---
app.post('/api/send-otp', async (req, res) => {
  const { phone } = req.body;
  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  console.log(`\n📲 SMS TO ${phone}: OTP is ${otp}\n`); 
  
  let user = await User.findOne({ phone });
  if (!user) user = new User({ phone });
  user.otp = otp; 
  user.otpExpires = Date.now() + 5 * 60 * 1000; 
  await user.save();
  res.json({ success: true, message: "OTP sent" });
});

app.post('/api/verify-otp', async (req, res) => {
  const { phone, otp } = req.body;
  const user = await User.findOne({ phone, otp });
  if (!user || user.otpExpires < Date.now()) return res.status(400).json({ success: false, message: "Invalid/Expired OTP" });
  user.otp = null; 
  await user.save();
  res.json({ success: true, user });
});

// --- MARKET & CROP APIs (With Edit, Delete & Stock) ---
app.post('/api/add-crop', async (req, res) => {
  const { id, ...data } = req.body;
  if (id) {
    await Crop.findByIdAndUpdate(id, data); // Edit karega
  } else {
    await new Crop(data).save(); // Naya banayega
  }
  res.json({ success: true });
});

app.delete('/api/delete-crop/:id', async (req, res) => {
  await Crop.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

app.get('/api/get-crops', async (req, res) => {
  // Sirf wahi crops dikhayega jinka stock 0 se zyada hai
  res.json(await Crop.find({ totalStock: { $gt: 0 } }).sort({ createdAt: -1 }));
});

app.get('/api/my-listings/:phone', async (req, res) => {
  res.json(await Crop.find({ phone: req.params.phone }).sort({ createdAt: -1 }));
});

// --- ORDER APIs (Multi-user & Stock Minus) ---
app.post('/api/place-order', async (req, res) => {
  const { buyerPhone, sellerPhone, cropName, totalAmount, cropId, quantity } = req.body;
  
  const order = new Order({ buyerPhone, sellerPhone, cropName, totalAmount });
  await order.save();

  // 🔥 Jaise hi order place hoga, Stock kam ho jayega
  if (cropId && quantity) {
    await Crop.findByIdAndUpdate(cropId, { $inc: { totalStock: -quantity } });
  }

  res.json({ success: true, order });
});

app.get('/api/farmer-orders/:phone', async (req, res) => {
  res.json(await Order.find({ sellerPhone: req.params.phone }).sort({ createdAt: -1 }));
});

app.get('/api/my-orders/:phone', async (req, res) => {
  res.json(await Order.find({ buyerPhone: req.params.phone }).sort({ createdAt: -1 }));
});

app.post('/api/update-status', async (req, res) => {
  await Order.findByIdAndUpdate(req.body.orderId, { status: req.body.status });
  res.json({ success: true });
});

app.listen(5000, '0.0.0.0', () => console.log('🚀 Server Live on 5000'));
