const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// 数据库初始化
const db = new sqlite3.Database('./mbti_database.db');

// 创建表
db.serialize(() => {
    // 用户测试结果表
    db.run(`CREATE TABLE IF NOT EXISTS test_results (
        id TEXT PRIMARY KEY,
        ip_address TEXT,
        gender TEXT,
        age TEXT,
        friend_gender_preference TEXT,
        friend_age_preference TEXT,
        answers TEXT,
        mbti_type TEXT,
        contact_info TEXT,
        contact_type TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // 管理员表
    db.run(`CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// MBTI题目
const mbtiQuestions = [
    {
        id: 1,
        question: "在社交聚会中，你通常更倾向于：",
        options: [
            { text: "主动与陌生人交谈，扩大社交圈", value: "E" },
            { text: "与熟悉的朋友深入交流", value: "I" }
        ]
    },
    {
        id: 2,
        question: "您的性别是：",
        options: [
            { text: "男性", value: "male" },
            { text: "女性", value: "female" }
        ]
    },
    {
        id: 3,
        question: "您的年龄段是：",
        options: [
            { text: "30-40岁", value: "30-40" },
            { text: "41-50岁", value: "41-50" },
            { text: "51-60岁", value: "51-60" },
            { text: "60岁以上", value: "60+" }
        ]
    },
    {
        id: 4,
        question: "做决定时，你更依赖：",
        options: [
            { text: "逻辑分析和客观事实", value: "T" },
            { text: "个人价值观和情感因素", value: "F" }
        ]
    },
    {
        id: 5,
        question: "面对新信息时，你更倾向于：",
        options: [
            { text: "关注具体的实际细节", value: "S" },
            { text: "关注整体模式和可能性", value: "N" }
        ]
    },
    {
        id: 6,
        question: "在日常生活中，你更喜欢：",
        options: [
            { text: "有计划、有条理地安排时间", value: "J" },
            { text: "灵活、随机地应对事情", value: "P" }
        ]
    },
    {
        id: 7,
        question: "在团队工作中，你通常：",
        options: [
            { text: "快速表达自己的想法和意见", value: "E" },
            { text: "先听取他人意见，再思考回应", value: "I" }
        ]
    },
    {
        id: 8,
        question: "学习新技能时，你更喜欢：",
        options: [
            { text: "循序渐进，按部就班", value: "S" },
            { text: "先了解整体概念，再深入细节", value: "N" }
        ]
    },
    {
        id: 9,
        question: "解决冲突时，你更倾向于：",
        options: [
            { text: "寻找公平合理的解决方案", value: "T" },
            { text: "考虑各方感受，寻求和谐", value: "F" }
        ]
    },
    {
        id: 10,
        question: "周末休息时，你更愿意：",
        options: [
            { text: "制定详细的计划并执行", value: "J" },
            { text: "随性而为，看心情决定", value: "P" }
        ]
    },
    {
        id: 11,
        question: "在沟通中，你更注重：",
        options: [
            { text: "信息的准确性和逻辑性", value: "T" },
            { text: "交流的和谐度和情感连接", value: "F" }
        ]
    },
    {
        id: 12,
        question: "面对变化时，你通常：",
        options: [
            { text: "提前准备，制定应对方案", value: "J" },
            { text: "随机应变，灵活处理", value: "P" }
        ]
    },
    {
        id: 13,
        question: "在社交场合中，你更：",
        options: [
            { text: "享受成为关注的焦点", value: "E" },
            { text: "更喜欢在角落观察", value: "I" }
        ]
    },
    {
        id: 14,
        question: "处理问题时，你更相信：",
        options: [
            { text: "过去的经验和具体事实", value: "S" },
            { text: "直觉和未来的可能性", value: "N" }
        ]
    },
    {
        id: 15,
        question: "您希望匹配的朋友性别是：",
        options: [
            { text: "同性朋友", value: "same" },
            { text: "异性朋友", value: "opposite" }
        ]
    }
];

// MBTI类型描述
const mbtiDescriptions = {
    "ISTJ": "务实的现实主义者，忠诚可靠，注重传统和秩序。",
    "ISFJ": "温暖的守护者，细心体贴，致力于保护他人。",
    "INFJ": "理想主义的组织者，有洞察力，致力于帮助他人。",
    "INTJ": "战略性的思考者，独立自主，追求知识。",
    "ISTP": "灵活的实践者，善于分析，享受动手操作。",
    "ISFP": "温和的艺术家，价值观驱动，追求和谐。",
    "INFP": "理想主义的治愈者，富有同情心，追求真实。",
    "INTP": "逻辑性的创新者，理性分析，追求理解。",
    "ESTP": "充满活力的实干家，适应性强，享受当下。",
    "ESFP": "自发的表演者，热情友好，享受生活。",
    "ENFP": "热情的倡导者，富有想象力，激励他人。",
    "ENTP": "聪明的辩论者，创新思维，挑战常规。",
    "ESTJ": "高效的管理者，组织有序，追求效率。",
    "ESFJ": "支持性的贡献者，和谐导向，关心他人。",
    "ENFJ": "有魅力的领导者，启发他人，致力于成长。",
    "ENTJ": "果断的领导者，战略思维，追求成就。"
};

// 计算MBTI类型
function calculateMBTI(answers) {
    let E_I = 0, S_N = 0, T_F = 0, J_P = 0;
    
    answers.forEach((answer, index) => {
        const question = mbtiQuestions[index];
        if (question && question.options) {
            const selectedOption = question.options.find(opt => opt.value === answer);
            if (selectedOption) {
                switch(selectedOption.value) {
                    case 'E': E_I++; break;
                    case 'I': E_I--; break;
                    case 'S': S_N++; break;
                    case 'N': S_N--; break;
                    case 'T': T_F++; break;
                    case 'F': T_F--; break;
                    case 'J': J_P++; break;
                    case 'P': J_P--; break;
                }
            }
        }
    });
    
    let mbti = '';
    mbti += E_I >= 0 ? 'E' : 'I';
    mbti += S_N >= 0 ? 'S' : 'N';
    mbti += T_F >= 0 ? 'T' : 'F';
    mbti += J_P >= 0 ? 'J' : 'P';
    
    return mbti;
}

// 获取客户端IP
function getClientIP(req) {
    return req.headers['x-forwarded-for'] || 
           req.connection.remoteAddress || 
           req.socket.remoteAddress ||
           (req.connection.socket ? req.connection.socket.remoteAddress : null);
}

// API路由
app.get('/api/questions', (req, res) => {
    res.json(mbtiQuestions);
});

app.post('/api/submit-test', (req, res) => {
    const { answers, gender, age, friendGenderPreference, friendAgePreference } = req.body;
    
    if (!answers || answers.length !== 15) {
        return res.status(400).json({ error: '答案数量不正确' });
    }
    
    const mbtiType = calculateMBTI(answers);
    const testId = uuidv4();
    const clientIP = getClientIP(req);
    
    db.run(
        `INSERT INTO test_results 
        (id, ip_address, gender, age, friend_gender_preference, friend_age_preference, answers, mbti_type, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [testId, clientIP, gender, age, friendGenderPreference, friendAgePreference, JSON.stringify(answers), mbtiType, 'pending'],
        function(err) {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: '数据库错误' });
            }
            
            res.json({
                success: true,
                testId: testId,
                mbtiType: mbtiType,
                description: mbtiDescriptions[mbtiType]
            });
        }
    );
});

app.post('/api/submit-contact', (req, res) => {
    const { testId, contactInfo, contactType } = req.body;
    
    if (!testId || !contactInfo || !contactType) {
        return res.status(400).json({ error: '缺少必要信息' });
    }
    
    // 检查联系方式是否已存在
    db.get(
        'SELECT id FROM test_results WHERE contact_info = ? AND id != ?',
        [contactInfo, testId],
        (err, row) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: '数据库错误' });
            }
            
            if (row) {
                return res.status(400).json({ error: '该联系方式已被使用' });
            }
            
            // 更新联系方式
            db.run(
                'UPDATE test_results SET contact_info = ?, contact_type = ?, status = ? WHERE id = ?',
                [contactInfo, contactType, 'waiting', testId],
                function(err) {
                    if (err) {
                        console.error(err);
                        return res.status(500).json({ error: '数据库错误' });
                    }
                    
                    res.json({ success: true, message: '提交成功，请等待匹配' });
                }
            );
        }
    );
});

app.get('/api/status/:testId', (req, res) => {
    const { testId } = req.params;
    
    db.get(
        'SELECT status FROM test_results WHERE id = ?',
        [testId],
        (err, row) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: '数据库错误' });
            }
            
            if (!row) {
                return res.status(404).json({ error: '测试结果不存在' });
            }
            
            res.json({ status: row.status });
        }
    );
});

// 管理后台API
app.get('/api/admin/results', (req, res) => {
    db.all(
        `SELECT id, ip_address, gender, age, friend_gender_preference, friend_age_preference, 
                answers, mbti_type, contact_info, contact_type, status, created_at
         FROM test_results 
         ORDER BY created_at DESC`,
        (err, rows) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: '数据库错误' });
            }
            
            res.json(rows);
        }
    );
});

app.post('/api/admin/match-success', (req, res) => {
    const { testId } = req.body;
    
    if (!testId) {
        return res.status(400).json({ error: '缺少测试ID' });
    }
    
    db.run(
        'UPDATE test_results SET status = ? WHERE id = ?',
        ['matched', testId],
        function(err) {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: '数据库错误' });
            }
            
            res.json({ success: true });
        }
    );
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
});
