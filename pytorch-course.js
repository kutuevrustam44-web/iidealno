// PyTorch: дополнение к курсу. Старые индексы/UID уроков не меняются,
// чтобы закладки, черновики и прогресс продолжали работать.
(() => {
  const add = (uid, order, title, lead, detail, code, extra, q, a, why, note) =>
    lessons.push({m:3, uid:'torch-foundation-'+uid, order, title, lead, detail, code, extra, q, a, why, note});
  // Эти четыре урока уже существуют в базовом курсе.
  const legacyOrder = {'unit-23':40,'unit-24':60,'unit-25':100,'unit-26':120};
  for (const l of lessons) if (l.m===3 && legacyOrder[l.uid]!=null) l.order=legacyOrder[l.uid];

  add('start', 10, 'Введение в PyTorch с нуля',
    'Начнём с самого простого: что такое PyTorch, зачем он нужен и как научить один вес делать правильные предсказания. Нейросети, видеокарта и готовые датасеты пока не требуются.',
    `PyTorch — библиотека Python для вычислений с тензорами и обучения моделей. Если Pandas нужен, чтобы читать и чистить таблицы, то PyTorch помогает превращать числа в прогнозы и автоматически вычислять, как поправить параметры модели. Его можно использовать и для табличных задач, и для картинок, и для текста.

Три главных понятия. Тензор (tensor) — контейнер с числами. Модель — функция, которая получает X и выдаёт прогноз. Loss — число, измеряющее величину ошибки. При обучении мы меняем параметры модели так, чтобы loss становился меньше. Структура нейросети задаёт набор операций, а её веса определяются по данным.

Разберём игрушечный пример. Даны точки (1, 2), (2, 4), (3, 6). Ищем число w, при котором прогноз равен w × x. Начинаем с w = 0: предсказания [0, 0, 0], ошибка среднеквадратичная MSE = (4 + 16 + 36) / 3. После обновлений w должен приблизиться к 2. PyTorch сам найдёт производную ошибки по весу.

Как запустить настоящий PyTorch: установи Python, в терминале выполни \`pip install torch\` (в ноутбуке — \`%pip install torch\`), затем проверь \`import torch\` и \`print(torch.__version__)\`. В Google Colab PyTorch часто уже установлен. Для первых уроков процессора CPU достаточно. Инструкции для установки с конкретной версией CUDA: pytorch.org/get-started/locally/.

В тренажёре верхний редактор запускает математический аналог на NumPy. Ниже расположен самостоятельный скрипт на PyTorch; его можно скопировать в Colab или скачать и запустить обычным Python. Начни с запуска обоих примеров, затем поменяй шаг обучения с 0.05 на 0.01 и сравни итоговую ошибку.`,
    `import numpy as np
x = np.array([1., 2., 3.])
y = np.array([2., 4., 6.])
w = 0.
for step in range(10):
    pred = w * x
    loss = np.mean((pred - y)**2)
    grad = np.mean(2 * (pred - y) * x)
    w -= 0.05 * grad
    print(step, round(loss, 4), round(w, 4))`,
    `import torch

x = torch.tensor([1., 2., 3.])
y = torch.tensor([2., 4., 6.])
w = torch.tensor(0., requires_grad=True)
optimizer = torch.optim.SGD([w], lr=0.05)

for step in range(10):
    optimizer.zero_grad()
    pred = w * x
    loss = ((pred - y)**2).mean()
    loss.backward()
    optimizer.step()
    print(step, round(loss.item(), 4), round(w.item(), 4))

print("Прогноз для 10:", (w.detach() * 10).item())`,
    ['Что меняется при обучении модели?', 'Значения входных данных', 'Обучаемые параметры модели', 'Правильные ответы'], 1,
    'Данные и цели фиксированы; оптимизатор подбирает параметры.', 'Не нужно сразу изучать CNN или Transformer. Сначала научись читать shape, понимать loss и выполнять один шаг обучения.');

  add('creation',20,'Создание тензоров и типы данных',
    'Тензор — аналог массива NumPy, который может участвовать в автоматическом дифференцировании и работать на ускорителе.',
    `Скаляр имеет форму (), вектор из трёх чисел — (3,), таблица из двух строк по три числа — (2, 3). \`shape\` описывает размеры осей, \`ndim\` — количество осей, \`numel()\` — число всех элементов. Пример: (32, 3, 28, 28) — батч 32 RGB-картинок, в нём 32 × 3 × 28 × 28 чисел.

Создаём данные через \`torch.tensor([1., 2.])\`, нули через \`torch.zeros(2, 3)\`, единицы через \`torch.ones(2, 3)\`, последовательность через \`torch.arange(6)\`, случайные нормальные числа через \`torch.randn(2, 3)\`. Фиксируй seed для повторяемости экспериментов: \`torch.manual_seed(42)\`.

Тип данных важен. Float32 — стандартный выбор для весов и входов нейросети. Long (int64) — тип индексов классов для CrossEntropyLoss. Bool — маски. Операция \`x.float()\` возвращает тензор вещественного типа; целочисленный тензор не может иметь requires_grad=True.

Pandas → NumPy → PyTorch: сначала выбери числовые признаки и обработай пропуски без утечки данных, затем \`torch.tensor(df[features].to_numpy(), dtype=torch.float32)\`. \`torch.from_numpy(a)\` обычно разделяет память с массивом a, поэтому изменения могут отражаться в обоих объектах. Для независимой копии используй clone().

Проверь, как меняются dtype, shape и размерность при создании каждого тензора. Один типичная проблема: табличный массив имеет float64, а модель float32. Явное приведение к float32 предотвращает конфликт.`,
    `import numpy as np
a = np.arange(6).reshape(2, 3)
b = a.astype(np.float32)
print(a, a.shape, a.ndim, a.size, a.dtype)
print(b.dtype)
print(np.zeros((2,3)), np.ones((2,3)))`,
    `import numpy as np
import torch

torch.manual_seed(42)
for x in [torch.tensor(5.),
          torch.arange(6).reshape(2,3),
          torch.zeros(2,3),
          torch.ones(2,3),
          torch.randn(2,3)]:
    print(x, x.shape, x.ndim, x.numel(), x.dtype)

a = np.array([[1., 2.], [3., 4.]], dtype=np.float32)
t = torch.from_numpy(a)
a[0, 0] = 100
print("Общая память:", t)
print("Классы:", torch.tensor([0, 2, 1], dtype=torch.long))`,
    ['Какой dtype обычно нужен для индексов классов в CrossEntropyLoss?', 'float64','torch.long','torch.bool'],1,
    'При обычной многоклассовой классификации целевые индексы имеют тип long.', 'Перед обучением выведи shape и dtype одной пачки.');

  add('index',30,'Индексация, срезы и операции по осям',
    'Научимся выбирать нужные элементы и агрегировать данные: это почти NumPy, но с аргументом dim.',
    `В таблице x формы (3, 4) запись x[0] извлекает строку, x[:, 1] — второй столбец, x[:2, :3] — прямоугольный срез. x[0, 1] — отдельное число. Маска x > 5 имеет тип bool, а x[x > 5] собирает элементы, удовлетворяющие условию.

\`x.sum(dim=0)\` сворачивает ось строк и вернёт сумму каждого столбца. \`x.sum(dim=1)\` сворачивает ось столбцов и вернёт сумму каждой строки. Аналогично mean, max, argmax. \`keepdim=True\` сохраняет свернутую ось размером 1, что облегчает последующие вычисления.

Для logits формы (batch, classes) нужно \`logits.argmax(dim=1)\`: выбираем класс для каждого объекта. Argmax возвращает индекс максимума, а max — его значение (в PyTorch max по оси также возвращает индексы).

Обычные срезы могут разделять память с исходным тензором. Если собираешься изменить срез, а исходные данные должны остаться неизменными, сделай clone(). Потренируйся прогнозировать shape каждого выражения до запуска.`,
    `import numpy as np
x = np.arange(12).reshape(3,4)
print(x)
print(x[:,1], x[x>5])
print("Суммы столбцов:", x.sum(axis=0))
print("Суммы строк:", x.sum(axis=1))
print("Индексы максимумов:", x.argmax(axis=1))`,
    `import torch
x = torch.arange(12).reshape(3,4)
print(x, x[:,1], x[x>5], sep="\\n")
print(x.sum(dim=0), x.sum(dim=1))
print(x.float().mean(dim=1, keepdim=True))
logits = torch.tensor([[2., 1., 5.], [7., 2., 0.]])
print("Классы:", logits.argmax(dim=1))
print("Максимумы:", logits.max(dim=1).values)`,
    ['Какой shape у x.sum(dim=1), если x имеет форму (8, 4)?','(4,)','(8,)','(8, 4)'],1,
    'Ось номер 1 исчезает, остаётся 8 строк.', 'Dim = 0 — не «по строкам» в бытовом смысле, а номер оси, которая сворачивается.');

  add('broadcast',50,'Broadcasting и умножение матриц',
    'Эти две операции лежат в основе обычных полносвязных слоёв, нормализации и внимания.',
    `При сложении тензоров PyTorch сопоставляет формы справа налево: размеры должны совпадать или один из них равен 1. Например, X формы (4, 3) и вектор b формы (3,) совместимы: один вектор прибавляется к каждой строке. (4, 3) и (4,) обычно несовместимы; для вычитания среднего отдельной строки нужно (4, 1).

Звёздочка * означает поэлементное умножение, а @ означает матричное. Для X формы (B, 3) и W формы (3, 2) результат X @ W имеет форму (B, 2). Каждый элемент результата — скалярное произведение строки X и столбца W. В nn.Linear(3, 2) веса хранятся как (2, 3), поэтому формула слоя X @ W.T + b.

Нормализация признаков: посчитай mean и std на обучающей выборке по оси 0, затем примени те же статистики к train и validation/test. Малое epsilon защищает от деления на ноль. Для изображения NCHW средние трёх каналов можно хранить как (1, 3, 1, 1).

Проверь формы входа и результата матричного умножения. Поменяй W так, чтобы у слоя было четыре выхода вместо двух. Затем попробуй вычислить форму смещения.`,
    `import numpy as np
x = np.arange(12, dtype=float).reshape(4,3)
w = np.array([[1.,0.],[0.,1.],[2.,-1.]])
b = np.array([1.,-2.])
print(x @ w + b)
mu = x.mean(axis=0)
sd = x.std(axis=0)
print((x-mu)/(sd+1e-8))`,
    `import torch
x = torch.arange(12, dtype=torch.float32).reshape(4,3)
w = torch.tensor([[1.,0.],[0.,1.],[2.,-1.]])
b = torch.tensor([1.,-2.])
print(x @ w + b)
print("Форма:", (x @ w + b).shape)
mu = x.mean(dim=0)
sd = x.std(dim=0, unbiased=False)
print((x-mu)/(sd+1e-8))`,
    ['X: (32, 5), W: (5, 3). Какова форма X @ W?','(32, 3)','(5, 5)','(32, 5, 3)'],0,
    'Внутренние размеры 5 совпадают, остаются 32 и 3.', 'При ошибке матричного умножения сначала выпиши обе формы.');

  add('device',55,'CPU, GPU, размещение данных',
    'GPU ускоряет большие матричные вычисления, но не делает модель автоматически лучше.',
    `У тензора имеется свойство device. Новый тензор обычно создаётся на CPU. \`torch.cuda.is_available()\` проверяет доступность CUDA. \`tensor.to(device)\` возвращает тензор на заданном устройстве, поэтому запиши x = x.to(device). Для модуля вызов model.to(device) переносит его параметры и буферы.

Данные, веса и цели, участвующие в одной операции, должны быть совместимы по устройству. Если модель на cuda, а батч на cpu, получишь ошибку Expected all tensors to be on the same device. Переноси батчи внутри цикла, а модель — перед созданием оптимизатора.

Когда требуется передать результат в NumPy, используй \`pred.detach().cpu().numpy()\`: detach отделяет тензор от графа, cpu переносит на CPU. Для одного числа удобен item(). Для первой маленькой сети CPU вполне достаточен.

В Colab можно включить GPU в настройках среды, но наличие ускорителя проверяй кодом, а не предполагай. Для воспроизводимости ставь seed, однако результаты на разных устройствах не обязаны быть побитово одинаковыми.`,
    `import numpy as np
x = np.array([[1.,2.],[3.,4.]], dtype=np.float32)
print("shape:", x.shape, "bytes:", x.nbytes)
print((x@x).tolist())`,
    `import torch
from torch import nn
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = nn.Linear(2,1).to(device)
x = torch.tensor([[1.,2.],[3.,4.]]).to(device)
with torch.inference_mode():
    pred = model(x)
print(device, x.device, next(model.parameters()).device)
print(pred.cpu().numpy())`,
    ['Почему нельзя просто вызвать x.to(device), не сохранив результат?','Это всегда удаляет x','Метод возвращает тензор; исходный x может остаться на CPU','CUDA не поддерживает .to()'],1,
    'Присваивай результат переноса тензора.', 'Не ставь CUDA вручную ради первых уроков: сначала запусти всё на CPU.');

  add('module',70,'Первый nn.Module и линейные слои',
    'Из отдельных тензоров переходим к настоящей модели с обучаемыми параметрами.',
    `Полносвязный слой nn.Linear(in_features, out_features) выполняет линейное преобразование. Для входа (B, 4) и Linear(4, 8) на выходе (B, 8). Всего 4 × 8 + 8 = 40 параметров, если bias включён. Ось батча сохраняется.

nn.Module — базовый класс моделей. В __init__ вызывается super().__init__(), затем создаются слои. В forward описывается путь данных: вход проходит через слои и возвращается результат. Слои, записанные как атрибуты модуля, автоматически регистрируются; model.parameters() позволяет оптимизатору получить их веса.

ReLU(x) = max(0, x). Без нелинейностей последовательность линейных слоёв эквивалентна одному линейному преобразованию. ReLU позволяет модели описывать более сложные зависимости. nn.Sequential удобен для простых последовательных моделей; отдельный класс нужен, когда архитектура имеет ветвления или нестандартные операции.

Вызов model(x), а не прямой model.forward(x), — обычный способ запуска модуля. Для диагностики выведи модель, форму прогноза и число параметров. В примере класс получает два признака и выдаёт три логита. Не добавляй softmax в конец перед CrossEntropyLoss.`,
    `import numpy as np
x = np.array([[1.,2.],[-1.,2.]])
w = np.array([[1.,-1.,2.],[2.,1.,0.]])
h = np.maximum(0, x @ w)
print(h, h.shape)`,
    `import torch
from torch import nn
torch.manual_seed(42)

class Classifier(nn.Module):
    def __init__(self):
        super().__init__()
        self.fc1 = nn.Linear(2, 8)
        self.act = nn.ReLU()
        self.fc2 = nn.Linear(8, 3)
    def forward(self, x):
        return self.fc2(self.act(self.fc1(x)))

model = Classifier()
x = torch.randn(4,2)
print(model)
print(model(x), model(x).shape)
print("Параметров:", sum(p.numel() for p in model.parameters()))`,
    ['Что возвращает модель с последним Linear(8, 3) при батче из 64 объектов?','(64, 3)','(3, 64)','(64, 8)'],0,
    'На каждый из 64 объектов приходится 3 выходных числа.', 'Изменяй архитектуру от входа к выходу, проверяя каждую размерность.');

  add('loss',80,'Функции потерь: MSE, BCE, CrossEntropy',
    'Loss указывает оптимизатору, насколько плох прогноз. Выбор зависит от типа задачи.',
    `Регрессия: nn.MSELoss усредняет квадраты ошибок между прогнозами и целями. Например, прогноз [2, 5], цель [3, 3]: MSE = (1 + 4) / 2 = 2.5. Для MAE используется nn.L1Loss. Следи за одинаковыми формами: прогноз (B, 1) и цель (B,) могут нежелательно расшириться при broadcasting.

Бинарная классификация: nn.BCEWithLogitsLoss принимает один необработанный логит на объект и вещественные метки 0 или 1 той же формы. Он численно устойчиво объединяет sigmoid и бинарную кросс-энтропию. На инференсе \`torch.sigmoid(logits)\` превращает логиты в вероятности; порог 0.5 соответствует логиту 0.

Многоклассовая классификация с одним правильным классом: nn.CrossEntropyLoss принимает logits формы (B, C) и target формы (B,) типа long с индексами 0…C−1. Он сам применяет log_softmax. Перед loss не надо вызывать softmax и не нужно переводить обычные метки в one-hot. Для вероятностей на инференсе используй softmax(dim=1).

Loss — оптимизируемая непрерывная величина. Accuracy и F1 — метрики качества. Их измеряем отдельно. Например, accuracy не меняется при небольшом изменении логита, пока не изменилась метка, поэтому напрямую оптимизировать accuracy градиентным спуском неудобно.

Сравни три примера. Попробуй сделать логит правильного класса самым большим: cross-entropy должна уменьшиться.`,
    `import numpy as np
pred = np.array([2.,5.])
y = np.array([3.,3.])
print("MSE:", np.mean((pred-y)**2))
z = np.array([[2.,0.,1.],[0.,3.,1.]])
y = np.array([0,1])
p = np.exp(z-z.max(axis=1,keepdims=True))
p /= p.sum(axis=1,keepdims=True)
print("CrossEntropy:", -np.log(p[np.arange(len(y)),y]).mean())
print("Accuracy:", (p.argmax(axis=1)==y).mean())`,
    `import torch
from torch import nn
print("MSE:", nn.MSELoss()(torch.tensor([2.,5.]), torch.tensor([3.,3.])))
binary = torch.tensor([-1.,2.,0.])
print("BCE:", nn.BCEWithLogitsLoss()(binary, torch.tensor([0.,1.,1.])))
logits = torch.tensor([[2.,0.,1.],[0.,3.,1.]])
target = torch.tensor([0,1], dtype=torch.long)
print("CE:", nn.CrossEntropyLoss()(logits,target))
print("Probabilities:", logits.softmax(dim=1))
print("Accuracy:", (logits.argmax(dim=1)==target).float().mean())`,
    ['Что подавать в CrossEntropyLoss в стандартной многоклассовой задаче?','Логиты и целочисленные индексы классов','Вероятности после softmax и строки','Предсказанные номера классов'],0,
    'CrossEntropyLoss вычисляет log_softmax внутри.', 'Не применяй sigmoid перед BCEWithLogitsLoss или softmax перед CrossEntropyLoss.');

  add('optimizer',90,'Оптимизаторы, градиенты и learning rate',
    'backward находит направление изменения весов, optimizer.step применяет обновление.',
    `У SGD простая формула: w_new = w_old − lr × grad. Здесь lr — learning rate. Маленький шаг может слишком медленно уменьшать ошибку, слишком большой — перескакивать минимум и приводить к росту loss. В примере (w−3)² производная равна 2(w−3).

Adam — популярный оптимизатор, учитывающий скользящие оценки первого и второго моментов градиента. Он подбирает масштаб обновления для отдельных параметров. Начальные значения lr часто выбирают около 0.001 для Adam и 0.01 для SGD, но это стартовые гипотезы, а не универсальные правила.

Цикл одного батча: optimizer.zero_grad() → prediction = model(x) → loss = criterion(prediction, y) → loss.backward() → optimizer.step(). Градиент накапливается в .grad; если забыть обнуление, обновление будет учитывать прошлые батчи. item() превращает loss в Python-число для логов, но не заменяй loss на item() перед backward.

Параметры оптимизатора — model.parameters(), а не входы или целевые метки. При взрывающемся градиенте полезно диагностировать причину, при необходимости уменьшить lr или применить clipping. Scheduler меняет learning rate по расписанию; на первом этапе он не обязателен.

Попробуй три lr в браузерном примере. При lr=1.1 траектория расходится: абсолютное расстояние от минимума каждый шаг увеличивается.`,
    `for lr in [0.05, 0.4, 1.1]:
    w = 0.
    history = []
    for _ in range(8):
        history.append(round((w-3)**2, 3))
        w -= lr*2*(w-3)
    print("lr =", lr, history)`,
    `import torch
for kind in [torch.optim.SGD, torch.optim.Adam]:
    w = torch.tensor(0., requires_grad=True)
    opt = kind([w], lr=0.1)
    for step in range(10):
        opt.zero_grad()
        loss = (w-3)**2
        loss.backward()
        opt.step()
    print(kind.__name__, w.item(), (w-3).square().item())`,
    ['Зачем optimizer.zero_grad() перед backward?','Чтобы стереть веса','Чтобы обнулить накопленные градиенты','Чтобы перемешать выборку'],1,
    'PyTorch по умолчанию складывает градиенты повторных обратных проходов.', 'Запиши пять строк цикла обучения без подсказки: обнуление, прогноз, loss, backward, шаг.');

  add('train',110,'Обучаем первую модель от начала до конца',
    'Соберём всё вместе: синтетическая регрессия, DataLoader, модель, оптимизатор и проверка на отложенных данных.',
    `Датасет: цель y = 2x₁ − 3x₂ + 1 плюс небольшой случайный шум. Обучение пытается восстановить коэффициенты. Используем 256 объектов train и 64 объекта validation, сгенерированных независимо.

Один batch — группа объектов, на которой считаем градиент. Одна epoch — один проход по всей обучающей выборке. При 256 объектах и batch_size=32 получается восемь обновлений за эпоху. На каждой эпохе можно перемешивать train. Validation не участвует в обновлениях.

MSELoss сравнивает предсказание и цель. У линейной модели выход (B,1), поэтому y тоже имеет форму (B,1). В конце каждой эпохи считаем среднее значение ошибки по объектам: умножаем среднюю ошибку пачки на фактическое количество объектов и делим сумму на размер датасета.

Валидация: model.eval() переводит слои в режим вычисления, а torch.inference_mode() отключает граф. Это две разные операции. В этом простом линейном примере eval не меняет прогнозы, но в более сложных моделях он важен. Проверяем, что ошибка на validation уменьшается.

К концу обучения веса должны оказаться около 2 и −3, смещение около 1. Результат не обязан совпадать идеально из-за шума. Попробуй уменьшить число эпох до 1, затем повысить до 20.`,
    `import numpy as np
rng = np.random.default_rng(42)
x = rng.normal(size=(256,2))
y = x @ np.array([2.,-3.]) + 1 + rng.normal(0,.1,256)
w = np.zeros(2)
b = 0.
for epoch in range(20):
    error = x @ w + b - y
    w -= .1 * (2*x.T @ error/len(x))
    b -= .1 * 2*error.mean()
    if epoch % 5 == 0:
        print(epoch, np.mean(error**2))
print("w, b:", w, b)`,
    `import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

torch.manual_seed(42)
def data(n):
    x = torch.randn(n,2)
    y = 2*x[:,0:1]-3*x[:,1:2]+1+0.1*torch.randn(n,1)
    return TensorDataset(x,y)

train = DataLoader(data(256), batch_size=32, shuffle=True)
valid = DataLoader(data(64), batch_size=32)
model = nn.Linear(2,1)
opt = torch.optim.SGD(model.parameters(),lr=0.05)
loss_fn = nn.MSELoss()
for epoch in range(12):
    model.train()
    total = 0.
    for x,y in train:
        opt.zero_grad()
        loss = loss_fn(model(x),y)
        loss.backward()
        opt.step()
        total += loss.item()*len(x)
    model.eval()
    with torch.inference_mode():
        val = sum(loss_fn(model(x),y).item()*len(x) for x,y in valid)
    print(epoch+1, total/len(train.dataset), val/len(valid.dataset))
print(model.weight.detach(), model.bias.detach())`,
    ['Сколько optimizer.step() за эпоху при 100 объектах, batch_size=32 и drop_last=False?','3','4','100'],1,
    'Три полных батча и один батч из четырёх объектов.', 'Не оценивай качество только на train. Сначала выведи train и validation loss.');

  add('validation',130,'Валидация, метрики, Dropout и переобучение',
    'Нам важна не только низкая ошибка на знакомых данных, а способность модели работать с новыми объектами.',
    `Разделение данных: train используется для обновления параметров, validation — для выбора архитектуры, lr и момента остановки; final test — для финальной независимой оценки. Не подбирай параметры по тестовым ответам. Нормализацию и другие обучаемые преобразования fit только на train. Для временных рядов применяй временное разделение, для связанных объектов — групповой split.

На train разрешены случайные преобразования, Dropout и обновление статистик BatchNorm. model.eval() отключает случайное выключение нейронов в Dropout и заставляет обычный BatchNorm использовать накопленные статистики. inference_mode() отключает построение графа, но сам по себе не переключает модель в eval.

Accuracy = число правильных предсказаний / число объектов. При дисбалансе классов она может скрывать провалы редких классов. F1-macro усредняет F1 по классам независимо от размера каждого класса. Для ROC-AUC используются непрерывные оценки/вероятности положительного класса, а не argmax.

Если train loss снижается, а validation loss устойчиво ухудшается, это признак переобучения. Возможные решения: более простая модель, регуляризация, разумные аугментации, early stopping. Выбирай лучший checkpoint по заранее выбранной validation-метрике. Один плохой шаг не доказывает переобучение: наблюдай несколько эпох.

Сравни поведение одного слоя Dropout в train и eval. Затем посчитай accuracy из готовых логитов. На настоящей валидации объединяй предсказания всех батчей перед расчётом нелинейных метрик вроде F1-macro.`,
    `import numpy as np
y = np.array([0,0,0,0,1])
p = np.array([0,0,0,0,0])
print("Accuracy:", (p==y).mean())
for c in [0,1]:
    tp = np.sum((y==c)&(p==c))
    fp = np.sum((y!=c)&(p==c))
    fn = np.sum((y==c)&(p!=c))
    print("Класс", c, "F1:", 2*tp/max(1,2*tp+fp+fn))`,
    `import torch
from torch import nn
torch.manual_seed(42)
drop = nn.Dropout(p=0.5)
x = torch.ones(12)
drop.train()
print("train:", drop(x))
drop.eval()
with torch.inference_mode():
    print("eval:", drop(x))
logits = torch.tensor([[3.,0.],[1.,2.],[4.,1.]])
y = torch.tensor([0,1,1])
print("Accuracy:", (logits.argmax(dim=1)==y).float().mean().item())`,
    ['Что нужно сделать на валидации модели с Dropout?','Вызвать только optimizer.step()','Включить model.train()','Вызвать model.eval() и использовать inference_mode()'],2,
    'eval меняет поведение слоёв, inference_mode отключает вычислительный граф.', 'На олимпийском таске используем ту же метрику для validation, что и на leaderboard.');

  add('checkpoint',140,'Сохранение модели и создание CSV-сабмита',
    'Модель обучена. Теперь важно уметь восстановить её и не перепутать порядок предсказаний.',
    `state_dict хранит обученные параметры и зарегистрированные буферы модели. Чтобы восстановить веса, сначала создай ту же архитектуру, затем вызови load_state_dict. Сохраняй torch.save(model.state_dict(), "model.pt"). Для загрузки доверенных весов используй torch.load с map_location и weights_only=True.

Для продолжения обучения дополнительно сохраняй optimizer.state_dict(), номер эпохи, лучшую метрику и конфигурацию. При выборе лучшей эпохи по validation сохраняй файл в момент улучшения; если хранишь лучший state_dict в памяти, сделай глубокую копию, иначе тензоры могут продолжать меняться.

Для соревнования обычно нужен CSV, а не файл модели. Загрузи тестовые признаки в том же порядке и с теми же преобразованиями, что и train. DataLoader для test должен иметь shuffle=False или возвращать ID вместе с каждым объектом. Для Accuracy/F1 часто требуются номера классов, для ROC-AUC обычно вероятности, для регрессии числа — смотри условие.

Перед сдачей проверь количество строк, уникальность ID, названия столбцов, отсутствие NaN и лишнего индекса Pandas. В примере модель обучается на синтетике, сохраняется во временный файл, затем строит CSV для пяти новых объектов. В реальной задаче вместо синтетического теста используй её test.csv.`,
    `import pandas as pd
import numpy as np
ids = [105,102,109,101]
logits = np.array([[1.,0.],[0.,1.],[2.,0.],[0.,3.]])
submission = pd.DataFrame({"id":ids,"target":logits.argmax(axis=1)})
assert submission.id.is_unique
assert not submission.isna().any().any()
print(submission.to_csv(index=False))`,
    `import torch
from torch import nn
import pandas as pd
from pathlib import Path
from tempfile import TemporaryDirectory
torch.manual_seed(42)
x = torch.randn(128,2)
y = (x[:,0]+x[:,1]>0).long()
net = nn.Linear(2,2)
opt = torch.optim.Adam(net.parameters(),lr=.05)
for _ in range(50):
    opt.zero_grad()
    loss = nn.CrossEntropyLoss()(net(x),y)
    loss.backward()
    opt.step()
with TemporaryDirectory() as folder:
    path = Path(folder)/"model.pt"
    torch.save(net.state_dict(),path)
    restored = nn.Linear(2,2)
    restored.load_state_dict(torch.load(path,map_location="cpu",weights_only=True))
    restored.eval()
    test = torch.randn(5,2)
    with torch.inference_mode():
        pred = restored(test).argmax(dim=1).cpu().numpy()
    submission = pd.DataFrame({"id":[105,102,109,101,110],"target":pred})
    assert submission.id.is_unique
    submission.to_csv("submission.csv",index=False)
    print(submission)`,
    ['Почему при создании CSV нежелателен shuffle=True, если ID не передаются вместе с батчами?','Модель начнёт переобучаться','Предсказания могут не совпасть с ID','Нельзя сохранить веса'],1,
    'Порядок строк теста должен соответствовать порядку предсказаний.', 'Для этого локального примера дополнительно установи pandas: pip install pandas.');

  add('debug',150,'Диагностика ошибок и олимпиадный чек-лист',
    'Практический алгоритм для ситуации «модель не учится» или «код падает».',
    `Шаг 1. Проверь данные: shape, dtype, device, пропуски, минимумы/максимумы, корректность меток. Для обычной CrossEntropyLoss метки — long с диапазоном 0…C−1. Если target=5 при трёх классах, будет ошибка индекса. Входы nn.Linear обычно float32.

Шаг 2. Выполни один forward без цикла. Проверь shape логитов и loss. Mat1 and mat2 shapes cannot be multiplied — типичная проблема неправильного числа входных признаков. Для MSE не допускай случайного broadcasting цели. Если loss стал NaN, сначала проверь NaN/Inf во входах, разумность масштабов и learning rate.

Шаг 3. Возьми один маленький батч и попытайся заметно уменьшить ошибку на нём. Это не оценка обобщения, а проверка работоспособности пайплайна. Если модель не может учиться даже на маленьком наборе, проверь соответствие X и y, наличие градиентов, порядок optimizer.zero_grad/backward/step, requires_grad и достаточную выразительность модели.

Шаг 4. Только после этого запускай полноценное обучение. Записывай loss и validation-метрику, сравнивай с простым baseline. Для табличных задач CatBoost/линейная модель нередко сильнее необоснованно сложной MLP; выбирай по честной валидации, а не по названию алгоритма.

Шаг 5. Проверь воспроизводимость, inference, сохранение весов и CSV. Не оптимизируй бесконечно на public leaderboard: это повышает риск подгонки под его выборку. Финальное качество оценивается на невидимых данных.`,
    `import numpy as np
x = np.array([[1.,2.],[3.,4.]])
w = np.zeros((2,3))
logits = x @ w
y = np.array([0,2])
print("Вход:", x.shape, "логиты:", logits.shape, "цель:", y.shape)
assert np.isfinite(x).all()
assert y.min()>=0 and y.max()<logits.shape[1]`,
    `import torch
from torch import nn
torch.manual_seed(42)
x = torch.randn(16,2)
y = (x[:,0]+x[:,1]>0).long()
model = nn.Sequential(nn.Linear(2,8),nn.ReLU(),nn.Linear(8,2))
opt = torch.optim.Adam(model.parameters(),lr=.03)
assert x.dtype == torch.float32 and y.dtype == torch.long
assert torch.isfinite(x).all()
assert y.min()>=0 and y.max()<2
for step in range(60):
    opt.zero_grad()
    logits = model(x)
    assert logits.shape==(len(x),2)
    loss = nn.CrossEntropyLoss()(logits,y)
    assert torch.isfinite(loss)
    loss.backward()
    assert all(p.grad is not None for p in model.parameters())
    opt.step()
    if step%20==0:
        print(step, loss.item())
print("Final loss:", nn.CrossEntropyLoss()(model(x),y).item())`,
    ['Что лучше сделать первым, если при обучении loss не уменьшается?','Сразу строить Transformer','Проверить данные, forward, градиенты и обучение на маленьком батче','Заглянуть в скрытые тестовые метки'],1,
    'Минимальный воспроизводимый эксперимент помогает локализовать ошибку.', 'Переходи к Computer Vision после того, как умеешь самостоятельно обучить простую модель.');
})();
