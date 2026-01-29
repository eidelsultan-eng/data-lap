const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));

// مسار تخزين البيانات
const DATA_DIR = path.join(__dirname, 'local_db');
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
}

// دالة لمساعدة قراءة وحفظ الملفات
const getFilePath = (collection) => path.join(DATA_DIR, `${collection}.json`);

const readCollection = (collection) => {
    const filePath = getFilePath(collection);
    if (!fs.existsSync(filePath)) return [];
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
};

const writeCollection = (collection, data) => {
    fs.writeFileSync(getFilePath(collection), JSON.stringify(data, null, 2));
};

// --- API Endpoints ---

// نقطة فحص الاتصال
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

// جلب كل البيانات من مجموعة معينة
app.get('/api/:collection', (req, res) => {
    const data = readCollection(req.params.collection);
    res.json(data);
});

// إضافة بيانات جديدة
app.post('/api/:collection', (req, res) => {
    const { collection } = req.params;
    const newData = req.body;
    const data = readCollection(collection);

    // إسناد ID إذا لم يوجد
    if (!newData.id) newData.id = Date.now().toString();
    newData.serverTimestamp = new Date().toISOString();

    data.push(newData);
    writeCollection(collection, data);
    res.json({ success: true, item: newData });
});

// تحديث بيانات موجودة
app.put('/api/:collection/:id', (req, res) => {
    const { collection, id } = req.params;
    let data = readCollection(collection);
    const index = data.findIndex(item => item.id === id || item.patient_id === id);

    if (index !== -1) {
        data[index] = { ...data[index], ...req.body, updatedAt: new Date().toISOString() };
        writeCollection(collection, data);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'Item not found' });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`DMS Local Server is running on http://localhost:${PORT}`);
    console.log(`Other devices can connect using your IP address!`);
});
