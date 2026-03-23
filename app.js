/**
 * Arduino Educational Platform - Core Logic
 */

// Global Error Handler for Professional Stability
const Store = {
    user: null,
    isAdminLoggedIn: localStorage.getItem('arduino_admin_active') === 'true',
    lessons: JSON.parse(localStorage.getItem('arduino_lessons')) || [],
    projects: [],
    user_projects: [],
    uploads: [],
    videos: [],
    quizzes: [],
    currentView: 'home'
};
window.onerror = (msg, url, line, col, error) => {
    console.error('Global Error:', msg, 'at', line, ':', col);
    const mount = document.getElementById('view-mount');
    if (mount) mount.innerHTML = `<div class="card" style="border-top:4px solid #ef4444"><h2>خطأ في النظام</h2><p>عذراً، حدث خطأ غير متوقع. يرجى إعادة تحميل الصفحة.</p><button class="btn btn-primary" onclick="location.reload()">إعادة تحميل</button></div>`;
    return false;
};

window.onunhandledrejection = (event) => {
    console.error('Unhandled Rejection:', event.reason);
};

// IndexedDB Utility
const DB = {
    name: 'ArduinoEduDB',
    version: 2,
    instance: null,

    init() {
        return new Promise((resolve, reject) => {
            // Timeout to prevent hanging the whole UI
            const timeout = setTimeout(() => reject('Database initialization timed out'), 3000);

            const request = indexedDB.open(DB.name, DB.version);
            request.onerror = (e) => {
                clearTimeout(timeout);
                reject('Database error: ' + e.target.errorCode);
            };
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('files')) {
                    db.createObjectStore('files', { keyPath: 'id', autoIncrement: true });
                }
                if (!db.objectStoreNames.contains('user_projects')) {
                    db.createObjectStore('user_projects', { keyPath: 'id', autoIncrement: true });
                }
                if (!db.objectStoreNames.contains('videos')) {
                    db.createObjectStore('videos', { keyPath: 'id', autoIncrement: true });
                }
            };
            request.onsuccess = (e) => {
                clearTimeout(timeout);
                DB.instance = e.target.result;
                resolve();
            };
        });
    },

    saveFile(file) {
        return new Promise((resolve, reject) => {
            if (!DB.instance) {
                reject('قاعدة البيانات غير متوفرة. حاول تحديث الصفحة.');
                return;
            }
            const transaction = DB.instance.transaction(['files'], 'readwrite');
            const store = transaction.objectStore('files');
            const data = {
                name: file.name,
                type: file.type,
                size: file.size,
                blob: file,
                date: new Date().toLocaleDateString('ar-EG')
            };
            const request = store.add(data);
            request.onsuccess = () => {
                console.log('File saved to IDB:', file.name);
                resolve();
            };
            request.onerror = (e) => {
                console.error('IDB Add Error:', e);
                reject('Error saving file: ' + e.target.error.message);
            };
        });
    },

    saveProject(project) {
        return new Promise((resolve, reject) => {
            const transaction = DB.instance.transaction(['user_projects'], 'readwrite');
            const store = transaction.objectStore('user_projects');
            const request = store.add(project);
            request.onsuccess = () => resolve();
            request.onerror = () => reject('Error saving project');
        });
    },

    getAllFrom(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = DB.instance.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject('Error fetching from ' + storeName);
        });
    },

    deleteFrom(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = DB.instance.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);
            request.onsuccess = () => resolve();
            request.onerror = () => reject('Error deleting from ' + storeName);
        });
    }
};

Object.assign(Store, {
    user: (() => { try { return JSON.parse(localStorage.getItem('arduino_student')); } catch (e) { return null; } })(),
    users: (() => { try { return JSON.parse(localStorage.getItem('arduino_users')) || []; } catch (e) { return []; } })(),
    admin: (() => { try { return JSON.parse(localStorage.getItem('arduino_admin_user')); } catch (e) { return null; } })(),
    admins: (() => { try { return JSON.parse(localStorage.getItem('arduino_admins')) || []; } catch (e) { return []; } })(),
    isAdminLoggedIn: localStorage.getItem('arduino_admin_active') === 'true',
    quiz_results: (() => { try { return JSON.parse(localStorage.getItem('arduino_quiz_results')) || []; } catch (e) { return []; } })(),
    lessons: (() => {
        const saved = (() => { try { return JSON.parse(localStorage.getItem('arduino_lessons')); } catch (e) { return null; } })();
        const defaults = [
            {
                id: 1,
                image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Arduino_Logo.svg/400px-Arduino_Logo.svg.png',
                title: 'معمارية المتحكم الدقيق (Harvard Architecture)',
                desc: 'فهم عميق لبنية ATmega328P، السجلات (Registers)، وذاكرة البرنامج مقابل ذاكرة البيانات.',
                content: `
                    <h3>مدخل إلى معمارية AVR</h3>
                    <p>يعتمد الأردوينو (وتحديداً لوحة أونو) على المتحكم الدقيق <strong>ATmega328P</strong> الذي يتبع معمارية <strong>Harvard</strong>. في هذه المعمارية، يتم فصل مسار نقل تعليمات البرنامج عن مسار نقل البيانات، مما يتيح للمعالج الوصول إلى الذاكرتين في وقت واحد، وهذا هو السر وراء السرعة العالية في تنفيذ العمليات مقارنة بمعمارية فون نيومان التقليدية.</p>
                    
                    <div class="note-box">
                        <strong>لماذا يدرس المهندسون هذه المعمارية؟</strong>
                        <ul>
                            <li><strong>Pipeline:</strong> القدرة على جلب التعليمة التالية بينما يتم تنفيذ التعليمة الحالية.</li>
                            <li><strong>Single Cycle Execution:</strong> معظم التعليمات تُنفذ في نبضة ساعة واحدة (1 Clock Cycle).</li>
                        </ul>
                    </div>

                    <h3>تنظيم الذاكرة في ATmega328P</h3>
                    <p>ينقسم النظام الداخلي إلى ثلاثة أنواع من الذاكرة:</p>
                    <ol>
                        <li><strong>Flash Memory (32KB):</strong> وهي الذاكرة غير المتطايرة التي يُخزن فيها الكود البرمجي الخاص بك.</li>
                        <li><strong>SRAM (2KB):</strong> الذاكرة المتطايرة التي تُستخدم لتخزين المتغيرات أثناء تشغيل البرنامج. ضيق مساحتها يتطلب من المبرمج كفاءة عالية في إدارة المتغيرات.</li>
                        <li><strong>EEPROM (1KB):</strong> ذاكرة دائمة يمكن للمبرمج القراءة منها والكتابة فيها لتخزين إعدادات لا تضيع عند فصل الطاقة.</li>
                    </ol>

                    <h3>وحدة الحساب والمنطق (ALU) والسجلات</h3>
                    <p>تحتوي الـ ALU على 32 سجل عمل (Working Registers) بعرض 8-بت. هذه السجلات متصلة مباشرة بالمعالج، مما يسمح بإجراء العمليات الحسابية والمنطقية بين سجلين وإعادة النتيجة في نبضة ساعة واحدة فقط. فهم كيفية تعامل الكومبايلر مع هذه السجلات يساعدك في كتابة كود "محسن" (Optimized).</p>

                    <h3>نظام الإدخال والإخراج (I/O)</h3>
                    <p>يتم التعامل مع المداخل والمخارج كعناوين في ذاكرة البيانات (Memory-Mapped I/O). كل طرف (Pin) مرتبط ببايت معين في الذاكرة يُسمى "السجل"، وتغيير قيمة هذا البايت هو ما يؤدي فعلياً لتغيير جهد الطرف من 0 إلى 5 فولت.</p>
                `
            },
            {
                id: 2,
                image: 'https://i.imgur.com/3JO6YJl.png',
                title: 'التلاعب بالسجلات (Port Manipulation)',
                desc: 'تجاوز دوال digitalWrite والتعامل المباشر مع سجلات DDRx و PORTx و PINx للسرعة القصوى.',
                content: `
                    <h3>ما وراء digitalWrite</h3>
                    <p>عند استخدام دالة <code>digitalWrite(13, HIGH)</code>، يقوم الأردوينو بسلسلة من العمليات (مثل التحقق من وجود الطرف، والتأكد من عدم استخدامه كمخرج PWM، وتحويل رقم الطرف إلى عنوان سجل). هذه العملية تستغرق حوالي <strong>50 نبضة ساعة</strong> (Clock Cycles). في المقابل، التلاعب بالسجل مباشرة يستغرق <strong>نبضة واحدة</strong> فقط!</p>

                    <h3>السجلات الثلاثة لكل منفذ (Port)</h3>
                    <p>في متحكم ATmega328P، يتم تجميع المداخل والمخارج في منافذ (Ports) مثل Port B, Port C, Port D. كل منفذ يتحكم به 3 سجلات:</p>
                    <ul>
                        <li><strong>DDRx:</strong> اختصار لـ Data Direction Register. يحدد ما إذا كان الطرف مدخل (0) أم مخرج (1).</li>
                        <li><strong>PORTx:</strong> يحدد حالة المخرج (HIGH/LOW) أو تفعيل مقاومة الرفع الداخلية (Pull-up) في حالة المداخل.</li>
                        <li><strong>PINx:</strong> يُستخدم لقراءة حالة المداخل فعلياً.</li>
                    </ul>

                    <h3>أمثلة برمجية متقدمة</h3>
                    <pre>
// جعل جميع أطراف المنفذ D مخارج (من الطرف 0 إلى 7)
DDRD = 0b11111111; 

// جعل الطرف رقم 13 (وهو PB5) مخرجاً بدون التأثير على الأطراف الأخرى
DDRB |= (1 << PB5);

// إخراج إشارة عالية على الطرف 13
PORTB |= (1 << PB5);

// عكس حالة الطرف 13 (Blink سريع جداً)
PORTB ^= (1 << PB5);
                    </pre>

                    <div class="note-box">
                        <strong>متى تستخدم هذه التقنية؟</strong>
                        <ul>
                            <li>عند الحاجة لتشغيل عدة أطراف في نفس اللحظة الزمنية تماماً.</li>
                            <li>في التطبيقات عالية السرعة مثل التحكم في شاشات العرض الملونة أو بروتوكولات الاتصال المبتكرة.</li>
                            <li>لتقليل حجم الكود النهائي (Binary Size).</li>
                        </ul>
                    </div>
                `
            },
            {
                id: 3,
                image: 'https://i.imgur.com/Q9cFzIu.png',
                title: 'المقاطعات البرمجية والعتادية (Interrupts)',
                desc: 'التعامل مع الأحداث الخارجية والداخلية باستخدام ISR (Interrupt Service Routines).',
                content: `
                    <h3>مفهوم المقاطعات (Understanding Interrupts)</h3>
                    <p>تخيل أنك تقرأ كتاباً وتنتظر اتصالاً هاتفياً. يمكنك إما النظر للهاتف كل دقيقة (Polling)، أو الانتظار حتى يرن الهاتف فترد عليه (Interrupt). المقاطعات تسمح للمتحكم بالاستجابة للأحداث "فور" وقوعها دون إضاعة الوقت في فحص الحساسات داخل حلقة <code>loop</code>.</p>

                    <h3>أنواع المقاطعات في الأردوينو</h3>
                    <ol>
                        <li><strong>Hardware Interrupts:</strong> ناتجة عن تغير في جهد الأطراف (مثل Pin 2 و Pin 3 في أونو).</li>
                        <li><strong>Timer Interrupts:</strong> تحدث عندما يصل عداد داخلي للقيمة المبرمجة.</li>
                        <li><strong>Software Interrupts:</strong> ناتجة عن تعليمات برمجية معينة.</li>
                    </ol>

                    <h3>دالة الخدمة (ISR - Interrupt Service Routine)</h3>
                    <p>هي دالة خاصة يتم استدعاؤها تلقائياً عند وقوع المقاطعة. يجب أن تتبع القواعد التالية:</p>
                    <ul>
                        <li>يجب أن تكون قصيرة قدر الإمكان.</li>
                        <li>لا تقبل أي وسائط (Parameters) ولا تعيد أي قيمة.</li>
                        <li>لا تستخدم دوال تعتمد على الوقت مثل <code>delay()</code> أو <code>Serial.print()</code> لأنها تعتمد هي نفسها على مقاطعات أخرى قد تكون معطلة.</li>
                    </ul>

                    <h3>مثال تطبيقي: زر المساعدة العاجل</h3>
                    <pre>
volatile bool emergencyTriggered = false;

void setup() {
  pinMode(2, INPUT_PULLUP);
  // ربط المقاطعة رقم 0 (الطرف 2) بدالة الطوارئ عند هبوط الجهد (FALLING)
  attachInterrupt(digitalPinToInterrupt(2), emergencyISR, FALLING);
}

void loop() {
  if (emergencyTriggered) {
    // اتخاذ إجراءات وقائية هنا
    stopAllMotors();
    emergencyTriggered = false;
  }
}

void emergencyISR() {
  emergencyTriggered = true; // نغير العلم فقط ونخرج بسرعة
}
                    </pre>
                `
            },
            {
                id: 4,
                image: '',
                title: 'المؤقتات والعدادات (Timers/Counters)',
                desc: 'فهم Timer0, Timer1, Timer2 وكيفية توليد موجات PWM دقيقة واستخدام الـ Prescalers.',
                content: `
                    <h3>المؤقتات: القلب النابض للمتحكم</h3>
                    <p>بدون المؤقتات، لا توجد وظائف <code>delay</code> أو <code>millis</code> أو حتى <code>analogWrite</code>. المؤقت هو ببساطة سجل رقمي يزيد قيمته مع كل نبضة ساعة. عندما يفيض هذا السجل (Overflow)، فإنه يطلق مقاطعة.</p>

                    <h3>المؤقتات الثلاثة في ATmega328P</h3>
                    <ul>
                        <li><strong>Timer0 (8-bit):</strong> يُستخدم للوظائف الزمنية الأساسية. تغيير إعداداته قد يؤدي لتعطل <code>delay()</code>.</li>
                        <li><strong>Timer1 (16-bit):</strong> مؤقت دقيق جداً (يصل لـ 65535 عدّة). مثالي لتوليد ترددات دقيقة أو قياس زمن نبضة.</li>
                        <li><strong>Timer2 (8-bit):</strong> يُستخدم غالباً في توليد الصوت (Tone) أو بروتوكولات الاتصال بالأشعة تحت الحمراء.</li>
                    </ul>

                    <h3>مفهوم الـ Prescaler</h3>
                    <p>بما أن سرعة الساعة هي 16MHz، فإن المؤقت سيفيض بسرعة هائلة. الـ Prescaler هو "قاسم للتردد" يسمح للمؤقت بالعدّ كل 8 أو 64 أو 256 أو 1024 نبضة ساعة، مما يطيل المدى الزمني للعدّ.</p>

                    <h3>وضع الـ CTC (Clear Timer on Compare)</h3>
                    <p>في هذا الوضع، يقوم المؤقت بالعد حتى يصل لقيمة معينة تضعها أنت في سجل المقارنة (OCR)، ثم يصفر نفسه ويطلق مقاطعة. هذا هو السر خلف توليد موجات مربعة بتردد محدد تماماً.</p>
                    
                    <pre>
// إعداد Timer1 لتوليد مقاطعة كل 1 ثانية بالضبط
void setupTimer1() {
  noInterrupts();           // تعطيل المقاطعات أثناء الإعداد
  TCCR1A = 0;              // تصفير السجلات
  TCCR1B = 0;
  TCNT1  = 0;
  OCR1A = 15624;            // (16*10^6) / (1024*1Hz) - 1
  TCCR1B |= (1 << WGM12);   // تفعيل وضع CTC
  TCCR1B |= (1 << CS12) | (1 << CS10); // Prescaler = 1024
  TIMSK1 |= (1 << OCIE1A);  // تفعيل مقاطعة المقارنة
  interrupts();             // إعادة تفعيل المقاطعات
}
                    </pre>
                `
            },
            {
                id: 5,
                image: '',
                title: 'بروتوكولات الاتصال الصناعية (I2C/SPI/UART)',
                desc: 'دراسة عميقة لتوقيتات الإشارات وكيفية تواصل عدة أجهزة على نفس الناقل.',
                content: `
                    <h3>لغات تواصل الآلات</h3>
                    <p>لكي يتحدث الأردوينو مع حساس أو شاشة أو متحكم آخر، يحتاج لبروتوكول اتصال. الاختيار يعتمد على السرعة، المسافة، وعدد الأسلاك المتاحة.</p>

                    <h3>1. بروتوكول UART (Universal Asynchronous Receiver-Transmitter)</h3>
                    <p>هو الاتصال التسلسلي التقليدي (Serial). لا يحتاج لسلك ساعة (Clock)، ولكنه يتطلب اتفاق الطرفين على سرعة محددة (Baud Rate). يستخدم سلكين فقط: TX و RX.</p>

                    <h3>2. بروتوكول I2C (Inter-Integrated Circuit)</h3>
                    <p>يُعرف أيضاً بـ TWI. يستخدم سلكين فقط (SDA للبيانات و SCL للساعة) لتوصيل حتى 128 جهازاً. يعتمد على نظام "السيد والعبد" (Master/Slave)، حيث يكون لكل جهاز عنوان "Address" خاص به.</p>

                    <h3>3. بروتوكول SPI (Serial Peripheral Interface)</h3>
                    <p>هو الأسرع على الإطلاق. يستخدم 4 أسلاك (MOSI, MISO, SCK, SS). يتم نقل البيانات بشكل متزامن وبسرعات قد تصل لـ 10Mbps. مثالي لشاشات الـ TFT وبطاقات الذاكرة SD.</p>

                    <div class="note-box">
                        <strong>مقارنة هندسية:</strong>
                        <ul>
                            <li><strong>I2C:</strong> توفير أسلاك، سرعة متوسطة، عنوان برمجي.</li>
                            <li><strong>SPI:</strong> سرعة هائلة، استهلاك أسلاك أكثر، اختيار الجهاز عبر سلك CS.</li>
                            <li><strong>UART:</strong> بسيط جداً، للمسافات المتوسطة، نقطة لنقطة فقط.</li>
                        </ul>
                    </div>
                `
            },
            {
                id: 6,
                image: '',
                title: 'تحويل الإشارات التماثلية (ADC & Reference)',
                desc: 'دقة الـ 10-bit، جهد المرجع الخارجي (AREF)، وتقنيات تقليل الضوضاء.',
                content: `
                    <h3>العالم التماثلي مقابل العالم الرقمي</h3>
                    <p>الحساسات في الطبيعة تعطي جهداً متغيراً (مثل 2.3 فولت)، لكن المعالج لا يفهم إلا الصفر والواحد. هنا يأتي دور محول الإشارة التماثلية إلى رقمية (Analog-to-Digital Converter).</p>

                    <h3>دقة الـ 10-bit وكيفية الحساب</h3>
                    <p>يحتوي الأردوينو على ADC بدقة 10 بت، أي أنه يقسم نطاق الجهد (0 إلى 5 فولت) إلى 1024 درجة (من 0 إلى 1023). 
                    <br>القرار (Resolution) = 5V / 1024 ≈ 4.88 ملي فولت لكل درجة.</p>

                    <h3>جهد المرجع (Analog Reference)</h3>
                    <p>افتراضياً، يقارن الأردوينو الإشارة بجهد 5 فولت. ولكن ماذا لو كان حساسك يعمل بين 0 و 1 فولت فقط؟ هنا ستخسر معظم الدقة. يمكنك استخدام <code>analogReference(INTERNAL)</code> لاستخدام مرجع 1.1 فولت داخلي، مما يزيد الدقة بشكل كبير جداً لتلك الإشارات الصغيرة.</p>

                    <h3>مشاكل الضوضاء (Signal Noise)</h3>
                    <p>الدوائر الإلكترونية مليئة بالتشوش. للحصول على قراءة مستقرة للهندسة الدقيقة:</p>
                    <ul>
                        <li><strong>Oversampling:</strong> أخذ 64 قراءة ثم حساب المتوسط.</li>
                        <li><strong>Decoupling:</strong> وضع مكثف صغير (100nF) بين طرف الحساس والـ GND.</li>
                        <li><strong>Ground Plane:</strong> التأكد من جودة التوصيل بالأرضي لعدم حدوث Ground Loop.</li>
                    </ul>
                `
            },
            {
                id: 7,
                image: '',
                title: 'إدارة الطاقة (Sleep Modes)',
                desc: 'تقليل استهلاك التيار إلى ميكرو أمبير لتطبيقات الـ IoT والبطاريات.',
                content: `
                    <h3>لماذا نحتاج لتوفير الطاقة؟</h3>
                    <p>في مشاريع الـ IoT التي تعمل بالبطاريات، لا يمكن للأردوينو أن يظل يعمل بكامل طاقته (يسحب حوالي 50mA). هدفنا هو تقليل هذا الاستهلاك لتتمكن البطارية من الصمود لشهور.</p>

                    <h3>أوضاع النوم (Sleep Modes)</h3>
                    <ol>
                        <li><strong>Idle Mode:</strong> يوقف المعالج فقط، وتبقى المؤقتات والمقاطعات تعمل.</li>
                        <li><strong>ADC Noise Reduction:</strong> يوقف كل شيء عدا الـ ADC للحصول على قراءة هادئة.</li>
                        <li><strong>Power-down Mode:</strong> "الغيبوبة العميقة". يتوقف كل شيء تقريباً، وينتظر المتحكم مقاطعة خارجية أو عداد الحراسة (Watchdog) للاستيقاظ. يقل الاستهلاك هنا لـ 0.1 ميكرو أمبير!</li>
                    </ol>

                    <h3>كيفية الاستيقاظ (Wake-up Sources)</h3>
                    <p>يمكننا إيقاظ المتحكم عن طريق:</p>
                    <ul>
                        <li>ضغط زر (External Interrupt).</li>
                        <li>وصول رسالة على منفذ السيريال.</li>
                        <li>مؤقت الـ Watchdog (مثيقظ داخلي يعمل بذبذبات منفصلة منخفضة الطاقة).</li>
                    </ul>

                    <pre>
#include &lt;avr/sleep.h&gt;

void goToSleep() {
  set_sleep_mode(SLEEP_MODE_PWR_DOWN); // اختيار أقصى توفير
  sleep_enable();                      // تفعيل خاصية النوم
  sleep_cpu();                         // الدخول في النوم الآن
  // سيتوقف الكود هنا حتى يحدث استيقاظ
  sleep_disable();                     // أول خطوة بعد الاستيقاظ
}
                    </pre>
                `
            },
            {
                id: 8,
                image: '',
                title: 'التحكم الرقمي (PID Control)',
                desc: 'بناء نظام توازن ذاتي باستخدام خوارزمية التناسب والتكامل والتفاضل.',
                content: `
                    <h3>التحكم الذكي: ما هو الـ PID؟</h3>
                    <p>خوارزمية PID هي العمود الفقري للتحكم في المصانع، الطائرات، والروبوتات. هي طريقة لتعديل المخرجات (مثل سرعة محرك) بناءً على مدى بعدها عن الهدف المطلوب.</p>

                    <h3>مكونات المعادلة الثلاثة:</h3>
                    <ul>
                        <li><strong>Proportional (P):</strong> "التناسب". قوة الرد تعتمد على حجم الخطأ الحالي فقط.</li>
                        <li><strong>Integral (I):</strong> "التكامل". ينظر للأخطاء المتراكمة في الماضي ليصحح الانحرافات الثابتة.</li>
                        <li><strong>Derivative (D):</strong> "التفاضل". يتنبأ بالمستقبل من خلال مراقبة سرعة تغير الخطأ، لدرء التجاوز (Overshoot).</li>
                    </ul>

                    <h3>تطبيقات عملية</h3>
                    <p>تُستخدم هذه الخوارزمية في الأردوينو للتحكم في:</p>
                    <ul>
                        <li>طائرات الـ الدرون (ليظل متوازناً في الهواء).</li>
                        <li>الطابعات ثلاثية الأبعاد (للحفاظ على درجة حرارة الفوهة ثابتة).</li>
                        <li>محركات السيرفو الصناعية.</li>
                    </ul>

                    <h3>نصيحة الضبط (Tuning Tips)</h3>
                    <p>ابدأ دائماً بضبط P حتى يبدأ النظام بالاستجابة بسرعة، ثم أضف D لتقليل الارتجاج، وأخيراً أضف I قليلاً جداً لإلغاء أي خطأ متبقي في الاستقرار الثابت.</p>
                `
            },
            {
                id: 9,
                image: '',
                title: 'تخزين البيانات (EEPROM & Flash)',
                desc: 'التعامل مع الذاكرة غير المتطايرة وتوزيع البيانات.',
                content: `
                    <h3>الذاكرة الدائمة: كيف لا ننسى؟</h3>
                    <p>المتحكم يحتاج أحياناً لتذكر إعدادات (مثل كلمة سر الواي فاي) حتى بعد فصل الكهرباء عنه. لا يمكن استخدام المتغيرات العادية (SRAM) لأنها تُمسح فوراً.</p>

                    <h3>الـ EEPROM (Electrically Erasable Programmable Read-Only Memory)</h3>
                    <p>هي ذاكرة داخلية صغيرة (1KB) تتحمل حوالي 100,000 عملية كتابة. هي ليست ملفات نصية، بل بايتات مرقمة من 0 إلى 1023.</p>

                    <h3>الـ Flash وكلمة PROGMEM</h3>
                    <p>ذاكرة البرنامج (Flash) كبيرة (32KB). إذا كان لديك مصفوفات كبيرة من النصوص أو البيانات الثابتة التي لا تتغير, فمن الخطأ وضعها في SRAM (التي هي 2KB فقط). نستخدم الكلمة المفتاحية <code>PROGMEM</code> لإجبار الكومبايلر على إبقاء هذه البيانات في الـ Flash، مما يوفر مساحة الـ SRAM للمتغيرات الحيوية.</p>

                    <pre>
const char longText[] PROGMEM = "هذا نص طويل جداً سيبقى في ذاكرة الفلاش";
                    </pre>

                    <div class="note-box">
                        <strong>تحذير هندسي:</strong>
                        <p>الكتابة المستمرة على الـ EEPROM داخل حلقة <code>loop</code> ستدمر الشريحة في غضون دقائق! استخدم دائماً <code>EEPROM.update()</code> التي لا تكتب إلا إذا كانت القيمة الجديدة مختلفة عن القديمة.</p>
                    </div>
                `
            },
            {
                id: 10,
                image: '',
                title: 'مشغل الأحداث المتصل (FreeRTOS)',
                desc: 'مقدمة لأنظمة التشغيل في الزمن الحقيقي على المتحكمات الصغيرة.',
                content: `
                    <h3>لماذا نحتاج نظام تشغيل (OS)؟</h3>
                    <p>في البرمجيات المعقدة، قد تحتاج لإرسال بيانات عبر الإنترنت، وقراءة حساس حرارة، والتحكم في محرك في نفس الوقت. استخدام <code>delay</code> سيوقف كل شيء. هنا يأتي دور <strong>FreeRTOS</strong> ليدير هذه المهام كأنها تعمل بالتوازي.</p>

                    <h3>المفاهيم الأساسية:</h3>
                    <ul>
                        <li><strong>Task:</strong> هي وظيفة برمجية مستقلة لها حلقتها الخاصة.</li>
                        <li><strong>Scheduler:</strong> "المنظم" الذي يعطي كل مهمة وقتاً محدداً من المعالج بناءً على أولويتها (Priority).</li>
                        <li><strong>Semaphore/Queue:</strong> طرق تواصل آمنة بين المهام لتبادل البيانات دون حدوث تضارب (Race Conditions).</li>
                    </ul>

                    <h3>نظام الزمن الحقيقي (Real-Time)</h3>
                    <p>على عكس ويندوز، يضمن FreeRTOS أن المهمة ذات الأولوية العالية ستنفذ في وقت محدد بدقة ميكرو-ثانية، وهذا حيوي جداً في أنظمة الفرامل التلقائية أو أجهزة التنفس الصناعي.</p>
                `
            },
            {
                id: 11,
                image: '',
                title: 'تحليل الإشارات والأعطال (Debugging)',
                desc: 'استخدام الـ Logic Analyzer وسيريال أوسيلوسكوب لتتبع الكود.',
                content: `
                    <h3>فن اكتشاف الأخطاء</h3>
                    <p>المهندس المحترف لا يكتفي بالتخمين. عندما يفشل الكود، نستخدم أدوات تحليل الإشارة لنرى ما يحدث فعلياً في الأسلاك.</p>

                    <h3>1. محلل المنطق (Logic Analyzer)</h3>
                    <p>جهاز صغير يوصل بالأطراف ليقوم برسم الإشارات الرقمية (0 و 1) على الكمبيوتر. يمكنك استخدامه لقراءة نبضات I2C والتأكد من أن الحساس يرسل الرد الصحيح.</p>

                    <h3>2. راسم الإشارة (Oscilloscope)</h3>
                    <p>يُستخدم لرؤية شكل الموجة التماثلية. هل الـ 5 فولت مستقرة؟ هل هناك ضوضاء (Ripples) تسبب إعادة تشغيل المتحكم؟</p>

                    <h3>3. تقنيات الـ Serial Debugging</h3>
                    <ul>
                        <li>استخدام <code>__FILE__</code> و <code>__LINE__</code> لطباعة مكان الخطأ بالضبط.</li>
                        <li>استخدام الـ <strong>Watchdog Timer</strong> لإعادة تشغيل النظام تلقائياً إذا تعمق الكود في حلقة لا نهائية (Safe-fail system).</li>
                    </ul>
                `
            },
            {
                id: 12,
                image: '',
                title: 'مشروع التخرج: نظام ذكي متكامل',
                desc: 'تصميم وبناء نظام مدمج (Embedded System) يحاكي التطبيقات الصناعية.',
                content: `
                    <h3>النظام المتكامل (Full System Design)</h3>
                    <p>في هذا المستوى، نقوم بدمج كل المهارات السابقة لبناء منتج حقيقي. المشروع المقترح هو <strong>"نظام حماية الغرف الحيوية"</strong>.</p>
                    
                    <h3>المواصفات الفنية المطلوبة:</h3>
                    <ul>
                        <li><strong>التحقق:</strong> قراءة بصمة أو كود سري (Keypad).</li>
                        <li><strong>المراقبة:</strong> مستشعر حركة وقراءة حرارة الغرفة وحفظها في EEPROM.</li>
                        <li><strong>التنبيه:</strong> شاشة LCD تعرض الحالة، وجرس إنذار (Buzzer) يعمل بتقنية PWM.</li>
                        <li><strong>الكفاءة:</strong> الدخول في وضع النوم عند عدم وجود حركة لتوفير الطاقة.</li>
                        <li><strong>التواصل:</strong> إرسال تقرير حالة كل ساعة عبر منفذ السيريال إلى شاشة مراقبة مركزية.</li>
                    </ul>

                    <p>الهدف من هذا المشروع هو اختبار قدرتك على إدارة الذاكرة المحدودة، والتعامل مع عدة بروتوكولات اتصال، وبرمجة منطق معقد يضمن استقرار النظام 24/7 دون توقف.</p>
                `
            }
        ];
        return saved && saved.length ? saved : defaults;
    })(),
    uploads: [],
    videos: [],
    projects: [
        {
            id: 'p1',
            title: 'نظام إشارة المرور الذكي',
            difficulty: 'مبتدئ',
            desc: 'تعلم التحكم في 3 مخارج رقمية بمواقيت مختلفة لمحاكاة إشارة مرور حقيقية.',
            components: ['3 مصابيح LED (أحمر، أصفر، أخضر)', '3 مقاومات 220 أوم', 'برد بورد (Breadboard)', 'أسلاك'],
            code: `// Traffic Light Simulation\nvoid setup() {\n  pinMode(13, OUTPUT);\n  pinMode(12, OUTPUT);\n  pinMode(11, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH); delay(5000);\n  digitalWrite(13, LOW);\n  digitalWrite(12, HIGH); delay(2000);\n  digitalWrite(12, LOW);\n  digitalWrite(11, HIGH); delay(5000);\n  digitalWrite(11, LOW);\n}`
        },
        {
            id: 'p2',
            title: 'رادار التحذير',
            difficulty: 'متوسط',
            desc: 'استخدام حساس Ultrasonic لتفعيل جرس عند الاقتراب من الأجسام.',
            components: ['حساس Ultrasonic HC-SR04', 'جرس (Buzzer)', 'أسلاك توصيل'],
            code: `// Distance Radar\nvoid loop() {\n  long duration, distance;\n  // ... measurement logic ...\n  if (distance < 20) digitalWrite(11, HIGH);\n  else digitalWrite(11, LOW);\n  delay(100);\n}`
        },
        {
            id: 'p3',
            title: 'مصباح الليل التلقائي',
            difficulty: 'مبتدئ',
            desc: 'مشروع يعتمد على حساس الضوء لتشغيل إضاءة الغرفة تلقائياً عند حلول الظلام.',
            components: ['حساس ضوئي LDR', 'مقاومة 10K أوم', 'LED', 'مقاومة 220 أوم'],
            code: `// Automatic Night Light\nvoid loop() {\n  int lightLevel = analogRead(A0);\n  if (lightLevel < 300) digitalWrite(13, HIGH);\n  else digitalWrite(13, LOW);\n}`
        }
    ],
    user_projects: [],
    libraries: [
        { name: 'LiquidCrystal', version: '1.0.7', desc: 'للتحكم في شاشات LCD بمختلف أحجامها.', url: 'https://downloads.arduino.cc/libraries/github.com/arduino-libraries/LiquidCrystal-1.0.7.zip' },
        { name: 'DHT sensor library', version: '1.4.4', desc: 'لقراءة حساسات الحرارة والرطوبة DHT11/DHT22.', url: 'https://downloads.arduino.cc/libraries/github.com/adafruit/DHT_sensor_library-1.4.4.zip' },
        { name: 'Servo', version: '1.2.1', desc: 'للتحكم في محركات السيرفو بدقة.', url: 'https://downloads.arduino.cc/libraries/github.com/arduino-libraries/Servo-1.2.1.zip' },
        { name: 'Wire', version: '1.0.0', desc: 'للاتصال عبر بروتوكول I2C.', url: 'https://github.com/arduino/ArduinoCore-avr/archive/refs/heads/master.zip' },
        { name: 'SPI', version: '1.0.0', desc: 'للاتصال السريع مع الأجهزة الطرفية.', url: 'https://github.com/arduino/ArduinoCore-avr/archive/refs/heads/master.zip' }
    ],
    quizzes: [
        {
            id: 1,
            title: 'اختبار أساسيات الأردوينو والإلكترونيات',
            questions: [
                { q: 'ما هو "عقل" لوحة الأردوينو؟', options: ['المقاومة', 'المتحكم الدقيق (Microcontroller)', 'المكثف'], a: 1 },
                { q: 'أي منفذ يستخدم لقراءة الحساسات التماثلية؟', options: ['Digital Pins', 'Analog Pins', 'Vin'], a: 1 },
                { q: 'ما هو الجهد التشغيلي الأساسي للوحة Arduino Uno؟', options: ['3.3V', '5V', '12V'], a: 1 },
                { q: 'كم عدد المنافذ التماثلية (Analog Pins) في لوحة الأردوينو أونو؟', options: ['4', '6', '8'], a: 1 },
                { q: 'ما هو الرمز الذي يدل على إمكانية استخدام المنفذ لـ PWM؟', options: ['~ (التيلدا)', '# (الهاشتاج)', '* (النجمة)'], a: 0 },
                { q: 'تقنية PWM تعني:', options: ['Pulse Width Modulation', 'Power With Microcontroller', 'Pin Wire Management'], a: 0 },
                { q: 'الطرف الأطول في الـ LED يمثل:', options: ['القطب السالب (Cathode)', 'القطب الموجب (Anode)', 'لا فرق بينهم'], a: 1 },
                { q: 'تستخدم المقاومة في دائرة الـ LED لـ:', options: ['زيادة شدة الإضاءة', 'تقليل التيار لتجنب احتراق الـ LED', 'تغيير لون الإضاءة'], a: 1 },
                { q: 'قيمة المقاومة التي ألوانها (أحمر، أحمر، بني) هي:', options: ['220 أوم', '330 أوم', '10 كيلوأوم'], a: 0 },
                { q: 'منفذ الـ GND في الأردوينو يعني:', options: ['الجهد الموجب', 'التيار المتردد', 'الأرضي (القطب السالب)'], a: 2 },
                { q: 'بناء دائرة بدون لوحة تجارب (Breadboard) يتطلب:', options: ['لحام الأسلاك', 'توصيل مباشر بالحساسات فقط', 'طاقة خارجية'], a: 0 },
                { q: 'ما هو الحد الأقصى للتيار لمنفذ رقمي واحد في الأردوينو؟', options: ['1A', '500mA', '40mA'], a: 2 },
                { q: 'ما هو المكون الذي يخزن شحنة كهربائية لاستخدامها لاحقاً؟', options: ['المكثف', 'الدايود', 'المقاومة'], a: 0 },
                { q: 'توصيل الـ LED بالعكس يؤدي إلى:', options: ['احتراقه فوراً', 'إضاءة بلون مختلف', 'عدم إضاءته إطلاقاً'], a: 2 },
                { q: 'يستخدم منفذ الـ Vin للـ:', options: ['قراءة الإشارات', 'إعطاء طاقة للأردوينو من مصدر خارجي', 'برمجة اللوحة'], a: 1 },
                { q: 'ما هو الدايود (Diode)؟', options: ['يضاعف الجهد', 'يسمح للتيار بالمرور في اتجاه واحد', 'يولد إشارات'], a: 1 },
                { q: 'عند توصيل مقاومتين (100 أوم) على التوالي، المقاومة الكلية هي:', options: ['50 أوم', '100 أوم', '200 أوم'], a: 2 },
                { q: 'عند توصيل مقاومتين (100 أوم) على التوازي، المقاومة الكلية هي:', options: ['50 أوم', '100 أوم', '200 أوم'], a: 0 },
                { q: 'بروتوكول I2C يستخدم منفذين وهما:', options: ['TX و RX', 'SDA و SCL', 'MOSI و MISO'], a: 1 },
                { q: 'في بروتوكول I2C، أي منفذ ينقل بيانات الساعة (Clock)؟', options: ['SDA', 'SCL', 'RX'], a: 1 },
                { q: 'منفذ الـ Reset في الأردوينو يُستخدم لـ:', options: ['مسح الكود نهائياً', 'إعادة تشغيل الكود من البداية', 'إيقاف الطاقة'], a: 1 },
                { q: 'مكون LDR هو:', options: ['حساس حرارة', 'حساس مسافة', 'مقاومة متغيرة بالضوء'], a: 2 },
                { q: 'لعمل دائرة باستخدام LDR نحتاج لتكوين:', options: ['مقسم جهد (Voltage Divider)', 'مضاعف تيار', 'مكثف سيراميك'], a: 0 },
                { q: 'مكون الـ Relay يُستخدم لـ:', options: ['التحكم في أحمال ذات جهد وتيار عالي', 'قياس الحرارة', 'إصدار أصوات'], a: 0 },
                { q: 'ما هي سرعة المعالج (Clock Speed) للوحة Arduino Uno؟', options: ['8 MHz', '16 MHz', '32 MHz'], a: 1 },
                { q: 'توصيل طاقة 12v مباشرة على منفذ 5v يؤدي إلى:', options: ['تلف المعالج', 'عمل اللوحة بكفاءة أكبر', 'لا شيء'], a: 0 },
                { q: 'كم عدد منافذ الطاقة GND في لوحة Arduino Uno؟', options: ['1', '2', '3'], a: 2 },
                { q: 'أي من الحساسات التالية هو حساس رقمي (Digital)؟', options: ['حساس الضوء LDR', 'زر الضغط (Push Button)', 'حساس الحرارة LM35'], a: 1 },
                { q: 'ما هو البورد المعتمد على رقاقة ESP8266؟', options: ['Arduino Mega', 'NodeMCU', 'Arduino Nano'], a: 1 },
                { q: 'أي المكونات التالية تستخدم لإصدار نغمة أو صوت؟', options: ['Buzzer', 'RGB LED', 'Relay'], a: 0 }
            ]
        },
        {
            id: 2,
            title: 'اختبار البرمجة (C++ و IDE)',
            questions: [
                { q: 'الدالة التي تُنفذ مرة واحدة فقط في البداية هي:', options: ['loop()', 'setup()', 'main()'], a: 1 },
                { q: 'الدالة التي تُنفذ بشكل متكرر مستمر هي:', options: ['setup()', 'start()', 'loop()'], a: 2 },
                { q: 'لتعريف منفذ كـ "مخرج"، نستخدم الأمر:', options: ['pinMode(pin, OUTPUT)', 'digitalWrite(pin, HIGH)', 'analogRead(pin)'], a: 0 },
                { q: 'الأمر المستخدم لكتابة إشارة رقمية عالية (HIGH) هو:', options: ['analogWrite', 'digitalWrite', 'digitalRead'], a: 1 },
                { q: 'للانتظار لمدة ثانية واحدة، نكتب:', options: ['delay(1)', 'wait(1000)', 'delay(1000)'], a: 2 },
                { q: 'دالة analogRead تُرجع قيمة تتراوح بين:', options: ['0 و 1023', '0 و 255', '0 و 100'], a: 0 },
                { q: 'دالة analogWrite (PWM) تقبل قيمة تتراوح بين:', options: ['0 و 1023', '0 و 255', '0 و 1'], a: 1 },
                { q: 'لتحويل قيمة من نطاق للآخر نستخدم دالة:', options: ['map()', 'constrain()', 'random()'], a: 0 },
                { q: 'ما هو النوع الصحيح لمتغير يحتوي على نص؟', options: ['int', 'String', 'boolean'], a: 1 },
                { q: 'ما هو النوع الصحيح لمتغير يخزن الأرقام العشرية؟', options: ['int', 'float', 'char'], a: 1 },
                { q: 'علامة التعليق لسطر واحد في لغة الأردوينو هي:', options: ['<!-- -->', '//', '/* */'], a: 1 },
                { q: 'المعامل المستخدم للمقارنة (هل يساوي؟) هو:', options: ['=', '==', '!='], a: 1 },
                { q: 'دالة Serial.begin() تُكتب عادة في:', options: ['loop()', 'setup()', 'خارج الدوال القابلة للتنفيذ'], a: 1 },
                { q: 'الأمر المستخدم لطباعة نص مع النزول لسطر جديد هو:', options: ['Serial.print()', 'Serial.println()', 'console.log()'], a: 1 },
                { q: 'علامة النهاية الإلزامية لكل سطر برمجي هي:', options: [':', '.', ';'], a: 2 },
                { q: 'كيف نُعرف متغيراً صحيحاً يحمل القيمة 5؟', options: ['int x = 5;', 'var x = 5;', 'x = 5;'], a: 0 },
                { q: 'داخل جملة if، كيف نكتب الشرط (إذا كانت x أكبر من 5)؟', options: ['if x > 5', 'if (x > 5)', 'if [x > 5]'], a: 1 },
                { q: 'أي حلقة تكرارية تستخدم عادة لتكرار الكود عدداً معروفاً من المرات؟', options: ['while', 'do-while', 'for'], a: 2 },
                { q: 'الكلمة المفتاحية لإرجاع قيمة من دالة هي:', options: ['return', 'break', 'continue'], a: 0 },
                { q: 'المعامل && يعني:', options: ['أو (OR)', 'و (AND)', 'ليس (NOT)'], a: 1 },
                { q: 'المعامل || يعني:', options: ['أو (OR)', 'و (AND)', 'ليس (NOT)'], a: 0 },
                { q: 'لربط مكتبة خارجية بالكود نستخدم أمر:', options: ['#include', '#define', 'import'], a: 0 },
                { q: 'من وظائف دالة millis():', options: ['توقف الكود كلياً', 'حساب الوقت المنقضي منذ بدء التشغيل', 'توليد أرقام عشوائية'], a: 1 },
                { q: 'تعليمة switch تستخدم مع:', options: ['case', 'if', 'loop'], a: 0 },
                { q: 'أين نخزن الثوابت التي لا تتغير بالذاكرة لنوفر المساحة؟', options: ['PROGMEM', 'EEPROM', 'SRAM'], a: 0 },
                { q: 'دالة random(10, 20) تنتج رقماً:', options: ['من 10 إلى 20', 'من 10 إلى 19', 'أكبر من 20'], a: 1 },
                { q: 'لكتابة قيمة حساس مسافة على الشاشة السرية نستخدم:', options: ['Serial.begin', 'Serial.println', 'Serial.read'], a: 1 },
                { q: 'لكتابة تعليق متعدد الأسطر نستخدم:', options: ['/* ... */', '// ... //', '<!-- ... -->'], a: 0 },
                { q: 'للخروج من حلقة تكرارية (Loop) مبكراً نستخدم:', options: ['return', 'continue', 'break'], a: 2 },
                { q: 'ما الفرق بين const و #define ؟', options: ['لا فرق إطلاقاً', 'const يحدد نوع المتغير، #define استبدال نصي فقط', 'define أحدث ومفضل دائماً'], a: 1 }
            ]
        }
    ],
    currentView: 'home'
});

const Views = {
    home: () => {
        if (Store.user) return Views.dashboard();
        return `
            <div class="view-home">
                <section class="hero-section" style="text-align: center; padding: 4rem 1rem; position: relative;">
                    <div class="badge" style="margin-bottom: 2rem">منهج معتمد 2024</div>
                    <h1 style="font-size: 4rem">احترف عالم الأردوينو</h1>
                    <p style="font-size: 1.4rem; max-width: 800px; margin: 0 auto 3rem">بوابتك المفصلة لتعلم الإلكترونيات والبرمجة التفاعلية بأحدث المناهج الهندسية.</p>
                    <div style="display: flex; gap: 1.5rem; justify-content: center; flex-wrap: wrap;">
                        <button class="btn btn-primary" onclick="Router.navigate('register-student')">سجل الآن مجاناً</button>
                        <button class="btn" onclick="Router.navigate('login-student')" style="background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border)">دخول الطلاب</button>
                    </div>
                </section>

                <div class="card" style="margin: 2rem 0; padding: 0; overflow: hidden; border: none; box-shadow: var(--shadow-lg);">
                    <img src="assets/arduino-uno.png" alt="Arduino Uno Board" style="width: 100%; height: 300px; object-fit: cover; opacity: 0.9; display: block;">
                </div>

                <section class="intro-section card" style="margin-top: 1rem;">
                    <div style="display: flex; gap: 2.5rem; flex-wrap: wrap; align-items: start;">
                        <div style="flex: 1; min-width: 300px;">
                            <h2 style="color: var(--primary-color); margin-bottom: 1.5rem;">ما هو الأردوينو (Arduino)؟</h2>
                            <p style="font-size: 1.15rem; line-height: 1.8; color: var(--text-main);">الأردوينو هو منصة إلكترونية مفتوحة المصدر (Open-Source) تعتمد على عتاد (Hardware) وبرمجيات (Software) سهلة الاستخدام. صُممت خصيصاً للمصممين، والمهندسين، والهواة، وكل من يهتم بخلق بيئات تفاعلية ذكية.</p>
                            <p style="margin-top: 1rem;">بدأ المشروع في عام 2005 في مدينة إيفريا الإيطالية كأداة للطلاب لخفض تكلفة تعلم التحكم الإلكتروني، ومنذ ذلك الحين تحول إلى ثورة عالمية في عالم الأنظمة المدمجة وأنظمة إنترنت الأشياء (IoT).</p>
                        </div>
                        <div style="flex: 1; min-width: 300px; display: grid; gap: 1.5rem;">
                            <div class="card" style="margin: 0; padding: 1.5rem; background: rgba(14, 165, 233, 0.05);">
                                <h3 style="font-size: 1.1rem; margin-bottom: 0.5rem;"><i class="fas fa-microchip" style="color: var(--primary-color); margin-left: 0.5rem;"></i> قوة المتحكمات الدقيقة</h3>
                                <p style="font-size: 0.95rem;">يتيح لك برمجة عقل إلكتروني يتفاعل مع العالم الخارجي عبر الحساسات والمحركات بدقة هندسية عالية.</p>
                            </div>
                            <div class="card" style="margin: 0; padding: 1.5rem; background: rgba(245, 158, 11, 0.05);">
                                <h3 style="font-size: 1.1rem; margin-bottom: 0.5rem;"><i class="fas fa-vial" style="color: var(--accent-color); margin-left: 0.5rem;"></i> منهج هندسي متكامل</h3>
                                <p style="font-size: 0.95rem;">تعلم مفاهيم معمارية الحاسب، البروتوكولات الصناعية، وخوارزميات التحكم المتقدمة بإسلوب تطبيقي.</p>
                            </div>
                        </div>
                    </div>
                </section>
                
                <div class="dashboard-grid" style="margin-top: 5rem">
                    <div class="card" onclick="Router.navigate('lessons')" style="cursor:pointer; transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-4px)'" onmouseout="this.style.transform=''">
                        <i class="fas fa-microchip fa-2x" style="color:var(--primary-color)"></i>
                        <h3>دروس متقدمة</h3>
                        <p>من الأساسيات حتى بناء أنظمة التشغيل (RTOS).</p>
                        <span style="color:var(--primary-color); font-size:0.85rem; font-weight:600">ابدأ الآن ←</span>
                    </div>
                    <div class="card" onclick="Router.navigate('quiz')" style="cursor:pointer; transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-4px)'" onmouseout="this.style.transform=''">
                        <i class="fas fa-vial fa-2x" style="color:var(--accent-color)"></i>
                        <h3>اختبارات ذاتية</h3>
                        <p>تقييم فوري لمستواك بعد كل وحدة تعليمية.</p>
                        <span style="color:var(--accent-color); font-size:0.85rem; font-weight:600">اختبر نفسك ←</span>
                    </div>
                    <div class="card" onclick="Router.navigate('projects')" style="cursor:pointer; background: var(--gradient-premium); border: none; transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-4px)'" onmouseout="this.style.transform=''">
                        <i class="fas fa-rocket fa-2x" style="color:white"></i>
                        <h3 style="color:white">مشاريع هندسية</h3>
                        <p style="color:rgba(255,255,255,0.8)">تطبيقات عملية تحاكي الأنظمة الصناعية الحقيقية.</p>
                        <span style="color:rgba(255,255,255,0.9); font-size:0.85rem; font-weight:600">شاهد المشاريع ←</span>
                    </div>
                </div>
            </div>
        `;
    },

    'login-student': () => `
        <div class="view-auth">
            <h1>دخول الطلاب</h1>
            <form id="login-student-form" class="card" onsubmit="event.preventDefault(); Actions.loginStudent(this)">
                <div class="form-group"><label>البريد الإلكتروني</label><input type="email" name="email" class="form-input" required></div>
                <div class="form-group"><label>كلمة المرور</label><input type="password" name="password" class="form-input" required></div>
                <button type="submit" class="btn btn-primary" style=\"width:100%\">دخول</button>
                <p style=\"text-align:center; margin-top:1rem\">ليس لديك حساب؟ <a href=\"#\" onclick=\"Router.navigate('register-student')\">سجل هنا</a></p>
            </form>
        </div>
    `,

    'register-student': () => `
        <div class="view-auth">
            <h1>إنشاء حساب طالب</h1>
            <form id="register-student-form" class="card" onsubmit="event.preventDefault(); Actions.registerStudent(this)">
                <div class="form-group"><label>الاسم</label><input type="text" name="fullname" class="form-input" required></div>
                <div class="form-group"><label>البريد الإلكتروني</label><input type="email" name="email" class="form-input" required></div>
                <div class="form-group"><label>كلمة المرور</label><input type="password" name="password" class="form-input" required></div>
                <button type="submit" class="btn btn-primary" style=\"width:100%\">إنشاء الحساب</button>
                <p style=\"text-align:center; margin-top:1rem\">لديك حساب؟ <a href=\"#\" onclick=\"Router.navigate('login-student')\">دخول</a></p>
            </form>
        </div>
    `,

    'login-admin': () => `
        <div class="view-auth">
            <h1>دخول الإدارة</h1>
            <form id="login-admin-form" class="card" onsubmit="event.preventDefault(); Actions.loginAdmin(this)">
                <div class="form-group"><label>كود الإدارة</label><input type="text" name="admin_id" class="form-input" required></div>
                <div class="form-group"><label>كلمة السر</label><input type="password" name="password" class="form-input" required></div>
                <button type="submit" class="btn btn-primary" style="width:100%">دخول المسؤول</button>
                <p style="text-align:center; margin-top:1rem">إدارة جديدة؟ <a href="#" onclick="Router.navigate('register-admin')">تسجيل كمدير جديد</a></p>
            </form>
        </div>
    `,

    'register-admin': () => `
        <div class="view-auth">
            <h1>تسجيل مدير جديد</h1>
            <form id="register-admin-form" class="card" onsubmit="event.preventDefault(); Actions.registerAdmin(this)">
                <div class="form-group"><label>الاسم</label><input type="text" name="fullname" class="form-input" required></div>
                <div class="form-group"><label>كود الإدارة المميز</label><input type="text" name="admin_id" class="form-input" required></div>
                <div class="form-group"><label>كلمة المرور</label><input type="password" name="password" class="form-input" required></div>
                <button type="submit" class="btn btn-primary" style="width:100%">إنشاء الحساب</button>
                <p style="text-align:center; margin-top:1rem">العودة إلى <a href="#" onclick="Router.navigate('login-admin')">دخول الإدارة</a></p>
            </form>
        </div>
    `,

    dashboard: () => `
        <div class="view-dashboard">
            <h1>مرحباً، ${Store.user ? Store.user.fullname : 'طالبنا العزيز'} 👋</h1>
            <div class="dashboard-grid">
                ${Store.lessons.map(l => `
                    <div class="card lesson-card" onclick=\"Router.navigate('lesson-${l.id}')\">
                        <i class=\"fas fa-microchip fa-2x\" style=\"color: var(--primary-color); margin-bottom: 1rem;\"></i>
                        <h3>${l.title}</h3>
                        <p>${l.desc}</p>
                    </div>
                `).join('')}
            </div>
        </div>
    `,

    lesson: (id) => {
        const lesson = Store.lessons.find(l => l.id == id);
        if (!lesson) return '<p>الدرس غير موجود.</p>';
        return `
            <div class="view-lesson-content">
                <button class="btn" onclick="Router.navigate('lessons')"><i class="fas fa-arrow-right"></i> العودة للدروس</button>
                <div class="card" style="margin-top:2rem">
                    ${lesson.image ? `<img src="${lesson.image}" alt="${lesson.title}" onerror="this.style.display='none'" style="width:100%; max-height:320px; object-fit:cover; border-radius:12px; margin-bottom:1.5rem;">` : ''}
                    <h1>${lesson.title}</h1>
                    <div class="lesson-body-content">${lesson.content}</div>
                </div>
            </div>
        `;
    },

    quiz: () => `
        <div class="view-quiz">
            <h1>قائمة الاختبارات</h1>
            <div class="dashboard-grid">
                ${Store.quizzes.map(q => `
                    <div class="card" onclick="Router.navigate('quiz-${q.id}')">
                        <i class="fas fa-question-circle fa-2x" style="color: var(--accent-color); margin-bottom: 1rem;"></i>
                        <h3>${q.title}</h3>
                        <p>اختبر معلوماتك في هذا القسم.</p>
                    </div>
                `).join('')}
            </div>
        </div>
    `,

    renderQuiz: (id) => {
        const quiz = Store.quizzes.find(q => q.id == id);
        if (!quiz) return '<p>الاختبار غير موجود.</p>';
        quiz.questions.sort(() => 0.5 - Math.random());
        return `
            <div class="view-quiz-single">
                <button class="btn" onclick="Router.navigate('quiz')" style="margin-bottom: 2rem;">العودة للقائمة</button>
                <div class="card">
                    <h1>${quiz.title}</h1>
                    <form id="quiz-form" onsubmit="event.preventDefault(); Actions.submitQuiz(this, ${quiz.id})">
                        ${quiz.questions.map((q, i) => `
                            <div class="form-group" style="margin-bottom: 2rem; border-bottom: 1px solid #eee; padding-bottom: 1rem;">
    <p><strong>س${i + 1}: ${q.q}</strong></p>
    ${q.options.map((opt, oi) => `
        <label style="display: block; margin: 0.5rem 0; cursor: pointer;">
            <input type="radio" name="q${i}" value="${oi}" required> ${opt}
        </label>
    `).join('')}
                            </div>
                        `).join('')}
                        <button type="submit" class="btn btn-primary" style="width: 100%">إرسال الإجابات</button>
                    </form>
                    <div id="quiz-result" style="margin-top: 2rem; display: none; text-align: center; padding: 2rem; border-radius: 15px;"></div>
                </div>
            </div>
        `;
    },

    register: () => Views['register-student'](),
    lessons: () => Views.dashboard(),

    projects: () => `
        <div class="view-projects">
            <header style=\"display:flex; justify-content:space-between; align-items:center; margin-bottom:2rem\">
                <h1>معرض المشاريع</h1>
                <button class="btn btn-primary" onclick=\"Router.navigate('new-project')\">إضافة مشروع</button>
            </header>
            <div class="dashboard-grid">
                ${Store.projects.map(p => `<div class=\"card\" onclick=\"Router.navigate('project-${p.id}')\"><h3>${p.title}</h3><p>${p.difficulty}</p></div>`).join('')}
                ${Store.user_projects.map(p => `<div class=\"card\" onclick=\"Router.navigate('userproject-${p.id}')\"><h3>${p.title}</h3><p>مشروع مستخدم</p></div>`).join('')}
            </div>
        </div>
    `,

    'new-project': () => `
        <div class="view-new-project">
            <h1>رفع مشروع جديد</h1>
            <form class="card" onsubmit=\"event.preventDefault(); Actions.saveUserProject(this)\">
                <div class=\"form-group\"><label>العنوان</label><input type=\"text\" name=\"title\" class=\"form-input\" required></div>
                <div class=\"form-group\"><label>الوصف</label><textarea name=\"desc\" class=\"form-input\" required></textarea></div>
                <div class=\"form-group\"><label>المكونات</label><input type=\"text\" name=\"components\" class=\"form-input\" required></div>
                <div class=\"form-group\"><label>الكود</label><textarea name=\"code\" class=\"form-input\" rows=\"10\" style=\"font-family:monospace\" required></textarea></div>
                <button type=\"submit\" class=\"btn btn-primary\">حفظ المشروع</button>
            </form>
        </div>
    `,

    renderProject: (id, isUser = false) => {
        const p = isUser ? Store.user_projects.find(proj => proj.id == id) : Store.projects.find(proj => proj.id === id);
        if (!p) return '<p>المشروع غير موجود.</p>';
        return `<div class=\"card\"><h1>${p.title}</h1><p>${p.desc}</p><pre>${p.code}</pre></div>`;
    },

    uploads: () => `
        <div class="view-uploads">
            <h1>مركز الملفات</h1>
            <div class=\"card\" style=\"text-align:center\">
                <input type=\"file\" id=\"file-input\" style=\"display:none\" onchange=\"Actions.handleFileUpload(this)\">
                <button class=\"btn btn-primary\" onclick=\"document.getElementById('file-input').click()\">رفع ملف</button>
            </div>
            <div class=\"dashboard-grid\" style=\"margin-top:2rem\">
                ${Store.uploads.map(u => `<div class=\"card\"><h4>${u.name}</h4><button class=\"btn\" onclick=\"Actions.openFile(${u.id})\">فتح</button></div>`).join('')}
            </div>
        </div>
    `,

    library: () => `
        <div class="view-library">
            <h1>المكتبة التقنية والأدوات</h1>
            <p>تحتوي هذه المنطقة على موارد هندسية متقدمة لدعم دراستك وتجاربك.</p>
            <div class="dashboard-grid">
                <div class="card" onclick="Router.navigate('datasheets')">
                    <i class="fas fa-file-pdf fa-3x" style="color:#ef4444; margin-bottom:1.5rem"></i>
                    <h3>Data Sheets</h3>
                    <p>المواصفات الفنية الدقيقة للقطع الإلكترونية والمتحكمات.</p>
                    <button class="btn btn-primary" style="width:100%">تصفح الملفات</button>
                </div>
                <div class="card" onclick="Router.navigate('simulators')">
                    <i class="fas fa-microchip fa-3x" style="color:var(--primary-color); margin-bottom:1.5rem"></i>
                    <h3>Simulators</h3>
                    <p>أدوات المحاكاة الاحترافية لبناء الدوائر واختبار الكود برمجياً.</p>
                    <button class="btn btn-primary" style="width:100%">فتح المحاكيات</button>
                </div>
                <div class="card" onclick="Router.navigate('calculators')">
                    <i class="fas fa-calculator fa-3x" style="color:var(--accent-color); margin-bottom:1.5rem"></i>
                    <h3>Engineering Tools</h3>
                    <p>أدوات حسابية تفاعلية للقيم الإلكترونية وبرمجة السجلات.</p>
                    <button class="btn btn-primary" style="width:100%">استخدام الأدوات</button>
                </div>
                <div class="card" onclick="Router.navigate('lib-list')">
                    <i class="fas fa-code fa-3x" style="color:#6366f1; margin-bottom:1.5rem"></i>
                    <h3>Standard Libraries</h3>
                    <p>مكتبات برمجية جاهزة للاستخدام في مشاريعك الخاصة.</p>
                    <button class="btn btn-primary" style="width:100%">تحميل المكتبات</button>
                </div>
            </div>
        </div>
    `,

    datasheets: () => `
        <div class="view-datasheets">
            <button class="btn" onclick="Router.navigate('library')" style="margin-bottom:2rem"><i class="fas fa-arrow-right"></i> العودة للمكتبة</button>
            <h1>مستودع البيانات الفنية (Data Sheets)</h1>
            <div class="dashboard-grid">
                ${[
            { name: 'ATmega328P', type: 'MCU', url: 'https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf' },
            { name: 'L298N Driver', type: 'Motor', url: 'https://www.sparkfun.com/datasheets/Robotics/L298_H_Bridge.pdf' },
            { name: 'HC-SR04', type: 'Sensor', url: 'https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf' },
            { name: 'ESP8266', type: 'WiFi', url: 'https://www.espressif.com/sites/default/files/documentation/0a-esp8266ex_datasheet_en.pdf' }
        ].map(d => `
                    <div class="card" style="display:flex; justify-content:space-between; align-items:center">
                        <div>
                            <span class="badge" style="margin-bottom:0.5rem">${d.type}</span>
                            <h3>${d.name}</h3>
                        </div>
                        <a href="${d.url}" target="_blank" class="btn"><i class="fas fa-download"></i> PDF</a>
                    </div>
                `).join('')}
            </div>
        </div>
    `,

    simulators: () => `
        <div class="view-simulators">
            <button class="btn" onclick="Router.navigate('library')" style="margin-bottom:2rem"><i class="fas fa-arrow-right"></i> العودة للمكتبة</button>
            <h1>المنصات التعليمية والمحاكيات</h1>
            <div class="dashboard-grid">
                <div class="card">
                    <h3>Wokwi Simulator</h3>
                    <p>أفضل محاكي برمجى يدعم الأردوينو و ESP32 مع محاكاة دقيقة للحساسات.</p>
                    <a href="https://wokwi.com" target="_blank" class="btn btn-primary" style="width:100%">ابدأ الآن</a>
                </div>
                <div class="card">
                    <h3>Tinkercad Circuits</h3>
                    <p>أداة للمبتدئين لبناء الدوائر وتجربة القطع بشكل ثلاثي الأبعاد.</p>
                    <a href="https://www.tinkercad.com/circuits" target="_blank" class="btn btn-primary" style="width:100%">ابدأ الآن</a>
                </div>
                <div class="card">
                    <h3>Proteus VSM</h3>
                    <p>المحاكي الصناعي الأول لتصميم الـ PCB واختبار الأنظمة المدمجة (غير مجاني).</p>
                    <a href="https://www.labcenter.com/" target="_blank" class="btn" style="width:100%">زيارة الموقع</a>
                </div>
            </div>
        </div>
    `,

    calculators: () => `
        <div class="view-calculators">
            <button class="btn" onclick="Router.navigate('library')" style="margin-bottom:2rem"><i class="fas fa-arrow-right"></i> العودة للمكتبة</button>
            <h1>أدوات حسابية تفاعلية</h1>
            <div class="dashboard-grid">
                <!-- Ohm's Law Calculator -->
                <div class="card">
                    <h3>حاسبة قانون أوم (Ohm's Law)</h3>
                    <div class="form-group"><label>الجهد (V)</label><input type="number" id="calc-v" class="form-input" placeholder="0"></div>
                    <div class="form-group"><label>المقاومة (Ω)</label><input type="number" id="calc-r" class="form-input" placeholder="0"></div>
                    <button class="btn btn-primary" onclick="Actions.calcOhm()" style="width:100%">احسب التيار</button>
                    <div id="calc-ohm-res" style="margin-top:1rem; font-weight:bold; color:var(--primary-color)"></div>
                </div>

                <!-- Resistor Color Code Calculator -->
                <div class="card">
                    <h3>حاسبة قيم المقاومات (4-Bands)</h3>
                    <p style="font-size: 0.9rem; margin-bottom: 1.5rem;">حدد ألوان الحلقات لمعرفة قيمة المقاومة بدقة.</p>
                    
                    <div style="display: grid; gap: 1rem; margin-bottom: 1.5rem;">
                        <div class="form-group">
                            <label>الحلقة الأولى (رقم 1)</label>
                            <select id="res-band1" class="form-input" onchange="Actions.calcResistor()" style="background: rgba(255,255,255,0.05)">
                                <option value="1" style="background:brown; color:white">بني (1)</option>
                                <option value="2" style="background:red; color:white">أحمر (2)</option>
                                <option value="3" style="background:orange; color:black">برتقالي (3)</option>
                                <option value="4" style="background:yellow; color:black">أصفر (4)</option>
                                <option value="5" style="background:green; color:white">أخضر (5)</option>
                                <option value="6" style="background:blue; color:white">أزرق (6)</option>
                                <option value="7" style="background:violet; color:white">بنفسجي (7)</option>
                                <option value="8" style="background:gray; color:white">رمادي (8)</option>
                                <option value="9" style="background:white; color:black">أبيض (9)</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>الحلقة الثانية (رقم 2)</label>
                            <select id="res-band2" class="form-input" onchange="Actions.calcResistor()" style="background: rgba(255,255,255,0.05)">
                                <option value="0" style="background:black; color:white">أسود (0)</option>
                                <option value="1" style="background:brown; color:white">بني (1)</option>
                                <option value="2" style="background:red; color:white">أحمر (2)</option>
                                <option value="3" style="background:orange; color:black">برتقالي (3)</option>
                                <option value="4" style="background:yellow; color:black">أصفر (4)</option>
                                <option value="5" style="background:green; color:white">أخضر (5)</option>
                                <option value="6" style="background:blue; color:white">أزرق (6)</option>
                                <option value="7" style="background:violet; color:white">بنفسجي (7)</option>
                                <option value="8" style="background:gray; color:white">رمادي (8)</option>
                                <option value="9" style="background:white; color:black">أبيض (9)</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>المضاعف (Multiplier)</label>
                            <select id="res-mult" class="form-input" onchange="Actions.calcResistor()" style="background: rgba(255,255,255,0.05)">
                                <option value="1" style="background:black; color:white">أسود (×1 Ω)</option>
                                <option value="10" style="background:brown; color:white">بني (×10 Ω)</option>
                                <option value="100" style="background:red; color:white">أحمر (×100 Ω)</option>
                                <option value="1000" style="background:orange; color:black">برتقالي (×1 kΩ)</option>
                                <option value="10000" style="background:yellow; color:black">أصفر (×10 kΩ)</option>
                                <option value="100000" style="background:green; color:white">أخضر (×100 kΩ)</option>
                                <option value="1000000" style="background:blue; color:white">أزرق (×1 MΩ)</option>
                                <option value="0.1" style="background:gold; color:black">ذهبي (×0.1 Ω)</option>
                                <option value="0.01" style="background:silver; color:black">فضي (×0.01 Ω)</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>نسبة الخطأ (Tolerance)</label>
                            <select id="res-tol" class="form-input" onchange="Actions.calcResistor()" style="background: rgba(255,255,255,0.05)">
                                <option value="1">بني (±1%)</option>
                                <option value="2">أحمر (±2%)</option>
                                <option value="5" selected>ذهبي (±5%)</option>
                                <option value="10">فضي (±10%)</option>
                            </select>
                        </div>
                    </div>
                    
                    <div id="res-result" style="text-align: center; padding: 1.5rem; background: var(--gradient-premium); border-radius: 12px;">
                        <span style="font-size: 0.8rem; display: block; opacity: 0.8; margin-bottom: 0.5rem;">قيمة المقاومة المقدرة:</span>
                        <h2 id="res-val-text" style="margin:0; color:white">--- Ω</h2>
                        <span id="res-tol-text" style="font-size: 0.9rem; opacity: 0.9">±--%</span>
                    </div>
                </div>
            </div>
        </div>
    `,

    'lib-list': () => `
        <div class="view-lib-list">
            <button class="btn" onclick="Router.navigate('library')" style="margin-bottom:2rem">العودة للمكتبة</button>
            <h1>مكتبات الأردوينو الجاهزة</h1>
            <div class="dashboard-grid">
                ${Store.libraries.map(lib => `
                    <div class="card">
                        <div style="display:flex; justify-content:space-between; align-items:start">
                            <h3>${lib.name}</h3>
                            <span class="badge" style="background:var(--primary-color); color:white; font-size:0.7rem">${lib.version}</span>
                        </div>
                        <p>${lib.desc}</p>
                        <button class="btn btn-primary" style="width:100%; margin-top:1rem" onclick="window.open('${lib.url}', '_blank')">تحميل المكتبة</button>
                    </div>
                `).join('')}
            </div>
        </div>
    `,

    admin: () => {
        if (!Store.isAdminLoggedIn) return Views['login-admin']();
        return `
            <div class="view-admin">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:2rem">
                    <h1 style="margin:0">لوحة التحكم</h1>
                    <button class="btn" onclick="Actions.logoutAdmin()"><i class="fas fa-sign-out-alt"></i> خروج</button>
                </div>

                <div style="display:flex; gap:1rem; flex-wrap:wrap; margin-bottom:2rem">
                    <button class="btn btn-primary" onclick="Router.navigate('add-lesson')"><i class="fas fa-plus"></i> إضافة درس جديد</button>
                    <button class="btn" onclick="Router.navigate('videos')"><i class="fas fa-video"></i> إدارة الفيديوهات</button>
                </div>

                <h2>الطلاب المسجلين</h2>
                <div class="card" style="overflow-x:auto;">
                    <table style="width:100%; border-collapse:collapse; text-align:right;">
                        <thead>
                            <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
                                <th style="padding:10px;">الاسم</th>
                                <th style="padding:10px;">البريد الإلكتروني</th>
                                <th style="padding:10px;">تاريخ التسجيل</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${Store.users && Store.users.length ? Store.users.map(u => `
                            <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                                <td style="padding:10px;">${u.fullname}</td>
                                <td style="padding:10px; color:var(--text-muted);">${u.email}</td>
                                <td style="padding:10px;">${u.registerDate || 'غير معروف'}</td>
                            </tr>
                            `).join('') : '<tr><td colspan="3" style="padding:10px;text-align:center;">لا يوجد طلاب مسجلين</td></tr>'}
                        </tbody>
                    </table>
                </div>

                <h2>نتائج الاختبارات</h2>
                <div class="card" style="overflow-x:auto;">
                    <table style="width:100%; border-collapse:collapse; text-align:right;">
                        <thead>
                            <tr style="border-bottom:1px solid rgba(255,255,255,0.1);">
                                <th style="padding:10px;">الطالب</th>
                                <th style="padding:10px;">الاختبار</th>
                                <th style="padding:10px;">النتيجة</th>
                                <th style="padding:10px;">النسبة</th>
                                <th style="padding:10px;">التاريخ</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${Store.quiz_results && Store.quiz_results.length ? Store.quiz_results.map(r => `
                            <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                                <td style="padding:10px;">${r.userName}</td>
                                <td style="padding:10px;">${r.quizTitle}</td>
                                <td style="padding:10px;">${r.score} / ${r.total}</td>
                                <td style="padding:10px; color:${r.percentage >= 50 ? '#10b981' : '#ef4444'}">${parseFloat(r.percentage).toFixed(1)}%</td>
                                <td style="padding:10px; color:var(--text-muted);">${r.date}</td>
                            </tr>
                            `).join('') : '<tr><td colspan="5" style="padding:10px;text-align:center;">لا توجد نتائج اختبارات بعد</td></tr>'}
                        </tbody>
                    </table>
                </div>

                <h2>إدارة الدروس</h2>
                <div class="dashboard-grid">
                    ${Store.lessons.map(l => `
                        <div class="card">
                            ${l.image ? `<img src="${l.image}" style="width:100%;height:100px;object-fit:cover;border-radius:8px;margin-bottom:0.75rem" onerror="this.style.display='none'">` : ''}
                            <h4>${l.title}</h4>
                            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:1rem">
    <button class="btn" onclick="Router.navigate('editlesson-${l.id}')"><i class="fas fa-edit"></i> تعديل</button>
    <button class="btn" style="color:#ef4444" onclick="Actions.deleteLesson(${l.id})"><i class="fas fa-trash"></i> حذف</button>
                            </div>
                        </div>
                    `).join('')}
                </div>

                <hr style="margin:2rem 0; opacity:0.1">
                <h2>ملفات مرفوعة</h2>
                <div class="dashboard-grid">
                    ${Store.uploads.map(u => `<div class="card"><h4>${u.name}</h4><button class="btn" style="color:red" onclick="Actions.deleteFile(${u.id})">حذف</button></div>`).join('')}
                </div>
            </div>
        `;
    },

    editLesson: (id) => {
        const lesson = Store.lessons.find(l => l.id == id);
        if (!lesson) return '<p>الدرس غير موجود.</p>';
        const currentImg = lesson.image || '';
        return `
            <div class="view-edit-lesson">
                <button class="btn" onclick="Router.navigate('admin')" style="margin-bottom:1.5rem"><i class="fas fa-arrow-right"></i> لوحة التحكم</button>
                <h1>تعديل: ${lesson.title}</h1>
                <form class="card" onsubmit="event.preventDefault(); Actions.updateLesson(${lesson.id}, this)">
                    <div class="form-group"><label>العنوان</label><input type="text" name="title" class="form-input" value="${lesson.title.replace(/"/g, '&quot;')}" required></div>
                    <div class="form-group"><label>الوصف الموجز</label><input type="text" name="desc" class="form-input" value="${lesson.desc.replace(/"/g, '&quot;')}" required></div>

                    <!-- Image Upload Panel -->
                    <div class="form-group">
                        <label>صورة الدرس</label>
                        <div style="border:2px dashed rgba(0,151,156,0.4); border-radius:12px; padding:1.5rem; background:rgba(0,151,156,0.03)">
                            <!-- Preview -->
                            <div id="img-preview-box" style="margin-bottom:1rem; text-align:center; display:${currentImg ? 'block' : 'none'}">
    <img id="img-preview" src="${currentImg}" alt="معاينة الصورة"
        style="max-width:100%; border-radius:10px; object-fit:cover;"
        onerror="this.parentElement.style.display='none'"
    >
                            </div>
                            <!-- File Input -->
                            <div style="display:flex; gap:0.75rem; flex-wrap:wrap; align-items:center; margin-bottom:1rem">
    <label class="btn btn-primary" style="cursor:pointer; margin:0">
        <i class="fas fa-upload"></i> رفع صورة من الجهاز
        <input type="file" id="lesson-img-file" accept="image/*" style="display:none"
            onchange="Actions.previewLessonImage(this, 'img-preview', 'img-preview-box', 'lesson-img-b64')">
    </label>
    <span style="color:var(--text-muted); font-size:0.85rem">أو</span>
    <input type="url" id="lesson-img-url" class="form-input" style="flex:1; min-width:180px"
        value="${currentImg.startsWith('data:') ? '' : currentImg}"
        placeholder="رابط صورة URL"
        oninput="Actions.applyUrlPreview(this.value,'img-preview','img-preview-box')">
                            </div>
                            <!-- Hidden base64 field -->
                            <input type="hidden" name="image" id="lesson-img-b64" value="${currentImg}">
                            <!-- Size Controls -->
                            <div style="display:flex; gap:1rem; flex-wrap:wrap; align-items:center">
    <i class="fas fa-expand-arrows-alt" style="color:var(--primary-color)"></i>
    <div style="display:flex; align-items:center; gap:0.5rem">
        <label style="font-size:0.85rem; margin:0">العرض:</label>
        <input type="text" id="img-width" class="form-input" placeholder="100%" style="width:90px"
            value="100%" oninput="Actions.resizeLessonImage('img-preview','img-width','img-height')">
    </div>
    <div style="display:flex; align-items:center; gap:0.5rem">
        <label style="font-size:0.85rem; margin:0">الارتفاع:</label>
        <input type="text" id="img-height" class="form-input" placeholder="auto" style="width:90px"
            value="auto" oninput="Actions.resizeLessonImage('img-preview','img-width','img-height')">
    </div>
    <button type="button" class="btn" style="font-size:0.8rem" onclick="document.getElementById('lesson-img-b64').value=''; document.getElementById('img-preview-box').style.display='none'; document.getElementById('lesson-img-url').value='';"><i class="fas fa-trash"></i> حذف الصورة</button>
                            </div>
                        </div>
                    </div>

                    <div class="form-group"><label>المحتوى (HTML)</label><textarea name="content" class="form-input" rows="15" required>${lesson.content}</textarea></div>
                    <div style="display:flex;gap:1rem">
                        <button type="submit" class="btn btn-primary" style="flex:1">حفظ التغييرات</button>
                        <button type="button" class="btn" onclick="Router.navigate('admin')">إلغاء</button>
                    </div>
                </form>
            </div>
        `;
    },

    'add-lesson': () => {
        if (!Store.isAdminLoggedIn) return Views['login-admin']();
        return `
            <div class="view-add-lesson">
                <button class="btn" onclick="Router.navigate('admin')" style="margin-bottom:1.5rem"><i class="fas fa-arrow-right"></i> لوحة التحكم</button>
                <h1>إضافة درس جديد</h1>
                <form class="card" onsubmit="event.preventDefault(); Actions.addLesson(this)">
                    <div class="form-group"><label>عنوان الدرس</label><input type="text" name="title" class="form-input" required placeholder="مثال: أساسيات الأردوينو"></div>
                    <div class="form-group"><label>الوصف الموجز</label><input type="text" name="desc" class="form-input" required placeholder="جملة قصيرة تصف موضوع الدرس"></div>
                    <!-- Image Upload Panel -->
                    <div class="form-group">
                        <label>صورة الدرس (اختياري)</label>
                        <div style="border:2px dashed rgba(0,151,156,0.4); border-radius:12px; padding:1.5rem; background:rgba(0,151,156,0.03)">
                            <div id="add-img-preview-box" style="margin-bottom:1rem; text-align:center; display:none">
    <img id="add-img-preview" alt="معاينة" style="max-width:100%; border-radius:10px; object-fit:cover;">
                            </div>
                            <div style="display:flex; gap:0.75rem; flex-wrap:wrap; align-items:center; margin-bottom:1rem">
    <label class="btn btn-primary" style="cursor:pointer; margin:0">
        <i class="fas fa-upload"></i> رفع صورة من الجهاز
        <input type="file" accept="image/*" style="display:none"
            onchange="Actions.previewLessonImage(this, 'add-img-preview', 'add-img-preview-box', 'add-img-b64')">
    </label>
    <span style="color:var(--text-muted); font-size:0.85rem">أو</span>
    <input type="url" class="form-input" style="flex:1; min-width:180px"
        placeholder="رابط صورة URL"
        oninput="Actions.applyUrlPreview(this.value,'add-img-preview','add-img-preview-box')">
                            </div>
                            <input type="hidden" name="image" id="add-img-b64" value="">
                            <div style="display:flex; gap:1rem; flex-wrap:wrap; align-items:center">
    <i class="fas fa-expand-arrows-alt" style="color:var(--primary-color)"></i>
    <div style="display:flex; align-items:center; gap:0.5rem">
        <label style="font-size:0.85rem; margin:0">العرض:</label>
        <input type="text" id="add-img-width" class="form-input" placeholder="100%" style="width:90px"
            value="100%" oninput="Actions.resizeLessonImage('add-img-preview','add-img-width','add-img-height')">
    </div>
    <div style="display:flex; align-items:center; gap:0.5rem">
        <label style="font-size:0.85rem; margin:0">الارتفاع:</label>
        <input type="text" id="add-img-height" class="form-input" placeholder="auto" style="width:90px"
            value="auto" oninput="Actions.resizeLessonImage('add-img-preview','add-img-width','add-img-height')">
    </div>
                            </div>
                        </div>
                    </div>
                    <div class="form-group"><label>المحتوى (HTML)</label><textarea name="content" class="form-input" rows="15" required placeholder="<h3>عنوان</h3><p>المحتوى هنا...</p>"></textarea></div>
                    <button type="submit" class="btn btn-primary" style="width:100%"><i class="fas fa-plus"></i> إضافة الدرس</button>
                </form>
            </div>
        `;
    },

    videos: () => `
        <div class="view-videos">
            <h1><i class="fas fa-video"></i> مركز الفيديوهات التعليمية</h1>
            <div class="card" style="text-align:center; padding:2rem; margin-bottom:2rem">
                <i class="fas fa-cloud-upload-alt fa-3x" style="color:var(--primary-color); margin-bottom:1rem"></i>
                <h3>رفع فيديو تعليمي</h3>
                <p style="margin-bottom:1.5rem">يمكنك رفع فيديوهات شرح للدروس بصيغة MP4 أو WebM</p>
                <input type="file" id="video-input" accept="video/*" style="display:none" onchange="Actions.handleVideoUpload(this)">
                <button class="btn btn-primary" onclick="document.getElementById('video-input').click()"><i class="fas fa-plus"></i> اختر فيديو للرفع</button>
            </div>
            <div id="video-list-container" class="dashboard-grid"></div>
        </div>
    `
};

const Router = {
    render: async (viewName) => {
        const mount = document.getElementById('view-mount');
        const sidebar = document.getElementById('sidebar');
        if (sidebar) sidebar.classList.remove('active');

        try {
            if (viewName === 'uploads' || viewName === 'admin') Store.uploads = await DB.getAllFrom('files').catch(() => []);
            if (viewName === 'projects' || viewName.startsWith('userproject-')) Store.user_projects = await DB.getAllFrom('user_projects').catch(() => []);
            if (viewName === 'videos') Store.videos = await DB.getAllFrom('videos').catch(() => []);

            let html = '';
            if (viewName.startsWith('userproject-')) {
                const id = viewName.split('-')[1];
                html = Views.renderProject(parseInt(id), true);
            } else if (viewName.startsWith('project-')) {
                const id = viewName.split('-')[1];
                html = Views.renderProject(id, false);
            } else if (viewName.startsWith('lesson-')) {
                const id = viewName.split('-')[1];
                html = Views.lesson(id);
            } else if (viewName.startsWith('quiz-')) {
                const id = viewName.split('-')[1];
                html = Views.renderQuiz(id);
            } else if (viewName.startsWith('editlesson-')) {
                const id = viewName.split('-')[1];
                html = Views.editLesson(id);
            } else if (Views[viewName]) {
                html = Views[viewName]();
            }

            if (html) {
                mount.innerHTML = html;
                Store.currentView = viewName;
                Router.updateActiveLink();
                window.scrollTo(0, 0);
                // Post-render hooks
                if (viewName === 'videos') setTimeout(() => Actions.renderVideoList(), 0);
                if (viewName === 'calculators') setTimeout(() => Actions.calcResistor(), 0);
            } else {
                mount.innerHTML = '<div class="card"><h1>خطأ</h1><p>عذراً، لم نتمكن من العثور على هذه الصفحة.</p><button class="btn" onclick="Router.navigate(\'home\')">العودة للرئيسية</button></div>';
            }
        } catch (err) {
            console.error('Render Error:', err);
            mount.innerHTML = `<div class="card"><h1>خطأ في النظام</h1><p>${err.message || err}</p><button class="btn" onclick="location.reload()">إعادة تحميل الصفحة</button></div>`;
        }
    },
    navigate: (viewName) => {
        Router.render(viewName);
        window.history.pushState({ view: viewName }, '', `#${viewName}`);
    },
    updateActiveLink: () => {
        document.querySelectorAll('.nav-link').forEach(link => {
            const v = link.dataset.view;
            link.classList.toggle('active', v === Store.currentView || (v === 'home' && Store.currentView === 'dashboard'));
        });
    }
};

const Actions = {
    loginStudent: (form) => {
        const data = Object.fromEntries(new FormData(form).entries());
        let userMatch = Store.users.find(u => u.email === data.email && u.password === data.password);
        if (!userMatch) {
            const savedUser = JSON.parse(localStorage.getItem('arduino_student'));
            if (savedUser && savedUser.email === data.email && savedUser.password === data.password) {
                userMatch = savedUser;
                userMatch.registerDate = new Date().toLocaleDateString('ar-EG');
                Store.users.push(userMatch);
                localStorage.setItem('arduino_users', JSON.stringify(Store.users));
            }
        }
        if (userMatch) {
            Store.user = userMatch;
            localStorage.setItem('arduino_student', JSON.stringify(userMatch));
            Router.navigate('dashboard');
            Actions.updateSidebar();
        } else alert('بيانات غير صحيحة');
    },
    registerStudent: (form) => {
        const user = Object.fromEntries(new FormData(form).entries());
        if (Store.users.find(u => u.email === user.email)) {
            alert('البريد الإلكتروني مسجل بالفعل!');
            return;
        }
        user.registerDate = new Date().toLocaleDateString('ar-EG');
        Store.users.push(user);
        localStorage.setItem('arduino_users', JSON.stringify(Store.users));
        localStorage.setItem('arduino_student', JSON.stringify(user));
        Store.user = user;
        Router.navigate('dashboard');
        Actions.updateSidebar();
    },
    registerAdmin: (form) => {
        const adminData = Object.fromEntries(new FormData(form).entries());
        if (Store.admins.find(a => a.admin_id === adminData.admin_id) || adminData.admin_id === 'admin') {
            alert('كود الإدارة مستخدم من قبل، يرجى اختيار كود آخر.');
            return;
        }
        Store.admins.push(adminData);
        localStorage.setItem('arduino_admins', JSON.stringify(Store.admins));
        Store.admin = adminData;
        Store.isAdminLoggedIn = true;
        localStorage.setItem('arduino_admin_active', 'true');
        localStorage.setItem('arduino_admin_user', JSON.stringify(adminData));
        Actions.updateSidebar();
        Router.navigate('admin');
    },
    loginAdmin: (form) => {
        const data = Object.fromEntries(new FormData(form).entries());
        const isDefault = data.admin_id === 'admin' && data.password === 'admin123';
        const customAdmin = Store.admins.find(a => a.admin_id === data.admin_id && a.password === data.password);

        if (isDefault || customAdmin) {
            const adminUser = customAdmin || { admin_id: 'admin', fullname: 'مدير النظام' };
            Store.admin = adminUser;
            Store.isAdminLoggedIn = true;
            localStorage.setItem('arduino_admin_active', 'true');
            localStorage.setItem('arduino_admin_user', JSON.stringify(adminUser));
            Actions.updateSidebar();
            Router.navigate('admin');
        } else alert('بيانات غير صحيحة');
    },
    logoutAdmin: () => {
        Store.isAdminLoggedIn = false;
        localStorage.removeItem('arduino_admin_active');
        Actions.updateSidebar();
        Router.navigate('home');
    },
    logout: () => {
        localStorage.removeItem('arduino_student');
        Store.user = null;
        Router.navigate('home');
        Actions.updateSidebar();
    },
    updateSidebar: () => {
        const userSection = document.querySelector('.user-section');
        if (!userSection) return;
        let html = '';

        if (Store.isAdminLoggedIn) {
            html += `<div class="nav-link" onclick="Router.navigate('admin')" style="color:var(--accent-color)"><i class="fas fa-lock-open"></i> لوحة الإدارة</div>`;
            html += `<div class="nav-link" onclick="Actions.logoutAdmin()" style="color:#ef4444; margin-top:0.5rem;"><i class="fas fa-sign-out-alt"></i> تسجيل خروج (المدير)</div>`;
        } else {
            html += `<div class="nav-link" onclick="Router.navigate('login-admin')" style="color:var(--accent-color); margin-top:0.5rem;"><i class="fas fa-user-shield"></i> دخول الإدارة (للمسؤولين)</div>`;
        }

        html += `<hr style="border: 0; border-top: 1px solid rgba(255,255,255,0.1); margin: 1rem 0;">`;

        if (Store.user) {
            html += `<div class="nav-link" onclick="Router.navigate('dashboard')"><i class="fas fa-user-circle"></i> لوحة الطالب: ${Store.user.fullname.split(' ')[0]}</div>`;
            html += `<div class="nav-link" onclick="Actions.logout()" style="color:#ef4444; margin-top:0.5rem;"><i class="fas fa-sign-out-alt"></i> تسجيل خروج (الطلاب)</div>`;
        } else {
            html += `<div class="nav-link" onclick="Router.navigate('login-student')"><i class="fas fa-sign-in-alt"></i> تسجيل دخول (الطلاب)</div>`;
            html += `<div class="nav-link" onclick="Router.navigate('register-student')"><i class="fas fa-user-plus"></i> حساب طالب جديد</div>`;
        }

        userSection.innerHTML = html;
    },
    handleFileUpload: async (input) => {
        if (input.files.length === 0) return;
        const loader = document.createElement('div');
        loader.innerHTML = '<div class="loader">جاري الرفع...</div>';
        document.getElementById('view-mount').appendChild(loader);

        try {
            for (const file of input.files) {
                await DB.saveFile(file);
                console.log('File saved:', file.name);
            }
            Store.uploads = await DB.getAllFrom('files'); // Refresh store
            alert('تم الرفع بنجاح');
            Router.render('uploads'); // Force re-render of uploads view
        } catch (err) {
            console.error('Upload Error:', err);
            alert('حدث خطأ أثناء الرفع: ' + err);
        }
    },
    deleteFile: async (id) => {
        if (confirm('حذف؟')) {
            await DB.deleteFrom('files', id);
            Router.render(Store.currentView);
        }
    },
    openFile: async (id) => {
        const files = await DB.getAllFrom('files');
        const file = files.find(f => f.id === id);
        if (file) window.open(URL.createObjectURL(file.blob), '_blank');
    },
    saveUserProject: async (form) => {
        const project = Object.fromEntries(new FormData(form).entries());
        project.date = new Date().toLocaleDateString('ar-EG');
        await DB.saveProject(project);
        Store.user_projects = await DB.getAllFrom('user_projects'); // Refresh cache
        alert('تم حفظ المشروع بنجاح');
        Router.navigate('projects');
    },

    updateLesson: (id, form) => {
        const data = Object.fromEntries(new FormData(form).entries());
        const index = Store.lessons.findIndex(l => l.id == id);
        if (index !== -1) {
            Store.lessons[index] = { ...Store.lessons[index], ...data };
            localStorage.setItem('arduino_lessons', JSON.stringify(Store.lessons));
            alert('تم تحديث الدرس بنجاح ✅');
            Router.navigate('admin');
        }
    },

    addLesson: (form) => {
        const data = Object.fromEntries(new FormData(form).entries());
        const newId = Store.lessons.length ? (Math.max(...Store.lessons.map(l => l.id)) + 1) : 1;
        Store.lessons.push({ id: newId, ...data });
        localStorage.setItem('arduino_lessons', JSON.stringify(Store.lessons));
        alert('تم إضافة الدرس بنجاح ✅');
        Router.navigate('admin');
    },

    deleteLesson: (id) => {
        if (!confirm('هل تريد حذف هذا الدرس نهائياً؟')) return;
        Store.lessons = Store.lessons.filter(l => l.id != id);
        localStorage.setItem('arduino_lessons', JSON.stringify(Store.lessons));
        Router.navigate('admin');
    },

    handleVideoUpload: async (input) => {
        if (!input.files.length) return;
        const mount = document.getElementById('view-mount');
        try {
            for (const file of input.files) {
                const transaction = DB.instance.transaction(['videos'], 'readwrite');
                const store = transaction.objectStore('videos');
                store.add({ name: file.name, type: file.type, size: file.size, blob: file, date: new Date().toLocaleDateString('ar-EG') });
            }
            await new Promise(r => setTimeout(r, 500));
            Store.videos = await DB.getAllFrom('videos').catch(() => []);
            Actions.renderVideoList();
            alert('تم رفع الفيديو بنجاح ✅');
        } catch (err) {
            alert('خطأ في رفع الفيديو: ' + err);
        }
    },

    renderVideoList: () => {
        const container = document.getElementById('video-list-container');
        if (!container) return;
        if (!Store.videos || !Store.videos.length) {
            container.innerHTML = '<div class="card" style="text-align:center; grid-column:1/-1"><p>لا توجد فيديوهات مرفوعة بعد.</p></div>';
            return;
        }
        container.innerHTML = Store.videos.map(v => `
            <div class="card">
                <video src="${URL.createObjectURL(v.blob)}" controls style="width:100%;border-radius:8px;margin-bottom:1rem"></video>
                <h4>${v.name}</h4>
                <p style="font-size:0.8rem; color:var(--text-muted)">${v.date}</p>
            </div>
        `).join('');
    },

    submitQuiz: (form, quizId) => {
        const quiz = Store.quizzes.find(q => q.id === quizId);
        const data = new FormData(form);
        let score = 0;
        quiz.questions.forEach((q, i) => {
            if (data.get(`q${i}`) == q.a) score++;
        });

        const resultDiv = document.getElementById('quiz-result');
        const percentage = (score / quiz.questions.length) * 100;

        if (Store.user) {
            Store.quiz_results.push({
                userEmail: Store.user.email,
                userName: Store.user.fullname,
                quizId: quizId,
                quizTitle: quiz.title,
                score: score,
                total: quiz.questions.length,
                percentage: percentage,
                date: new Date().toLocaleDateString('ar-EG')
            });
            localStorage.setItem('arduino_quiz_results', JSON.stringify(Store.quiz_results));
        }

        resultDiv.style.display = 'block';
        resultDiv.style.background = percentage >= 50 ? '#dcfce7' : '#fee2e2';
        resultDiv.style.color = percentage >= 50 ? '#166534' : '#991b1b';
        resultDiv.innerHTML = `
            <h3>نتيجتك: ${score} من ${quiz.questions.length}</h3>
            <p style="font-size: 1.5rem; font-weight: bold;">${percentage}%</p>
            <p>${percentage >= 50 ? 'أحسنت! لقد اجتزت الاختبار بنجاح.' : 'حاول مرة أخرى لتحسين نتيجتك.'}</p>
            <button class="btn" onclick="Router.navigate('quiz')" style="margin-top: 1rem;">العودة للاختبارات</button>
        `;
        form.querySelector('button[type="submit"]').style.display = 'none';
    },

    calcOhm: () => {
        const v = parseFloat(document.getElementById('calc-v').value);
        const r = parseFloat(document.getElementById('calc-r').value);
        if (v >= 0 && r > 0) {
            const i = v / r;
            document.getElementById('calc-ohm-res').innerText = `التيار المار (I) = ${i.toFixed(4)} أمبير`;
        } else {
            alert('يرجى إدخال قيم صحيحة (المقاومة يجب أن تكون أكبر من صفر)');
        }
    },

    calcResistor: () => {
        const b1 = parseInt(document.getElementById('res-band1').value);
        const b2 = parseInt(document.getElementById('res-band2').value);
        const mult = parseFloat(document.getElementById('res-mult').value);
        const tol = document.getElementById('res-tol').value;

        const rawValue = (b1 * 10 + b2) * mult;
        let formattedValue = '';

        if (rawValue >= 1000000) {
            formattedValue = (rawValue / 1000000).toFixed(rawValue % 1000000 === 0 ? 0 : 2) + ' MΩ';
        } else if (rawValue >= 1000) {
            formattedValue = (rawValue / 1000).toFixed(rawValue % 1000 === 0 ? 0 : 2) + ' kΩ';
        } else {
            formattedValue = rawValue.toFixed(rawValue % 1 === 0 ? 0 : 2) + ' Ω';
        }

        document.getElementById('res-val-text').innerText = formattedValue;
        document.getElementById('res-tol-text').innerText = `±${tol}%`;
    }
};

// Application Bootstrapper
const initApp = async () => {
    console.log('Initializing Arduino Edu Platform...');
    try {
        // 1. Initialize Database with safety timeout (already in DB.init)
        await DB.init().catch(err => {
            console.warn('DB Init Warning (Non-critical):', err);
        });

        // 2. Setup Navigation Event Listeners
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                const v = e.currentTarget.dataset.view;
                if (v) Router.navigate(v);
            });
        });

        // 3. Initialize Sidebar Navigation (Logo & Toggle)
        const toggle = document.getElementById('sidebar-toggle');
        const side = document.getElementById('sidebar');
        if (toggle && side) {
            toggle.onclick = () => {
                side.classList.toggle('active');
                if (toggle.querySelector('i')) {
                    toggle.querySelector('i').className = side.classList.contains('active') ? 'fas fa-times' : 'fas fa-bars';
                }
            };
        }

        // 4. Update Sidebar Content (User/Admin states)
        Actions.updateSidebar();

        // 5. Initial Routing
        const initialView = window.location.hash.replace('#', '') || 'home';
        await Router.render(initialView);

        console.log('App successfully initialized.');
    } catch (err) {
        console.error('Critical Boot Failure:', err);
        const mount = document.getElementById('view-mount');
        if (mount) {
            mount.innerHTML = `
                <div class="card" style="border-top: 4px solid #ef4444; animation: slideUp 0.4s ease;">
                    <h2 style="color: #ef4444">حدث خطأ أثناء التشغيل</h2>
                    <p>عذراً، لم نتمكن من تشغيل المنصة بشكل صحيح. قد يكون السبب في إعدادات المتصفح أو قاعدة البيانات المحلية.</p>
                    <code style="display:block; padding:1rem; background:rgba(0,0,0,0.2); border-radius:8px; margin: 1rem 0;">${err}</code>
                    <button class="btn btn-primary" onclick="location.reload()">إعادة تحميل الصفحة</button>
                </div>
            `;
        }
    }
};

// Start initialization based on document state
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}


