// 假資料：每一頁都讀這一份，換頁之後還在，改了這一份就從頭開始
const samples = {
  // 由舊到新；deletedByOther：別人剛刪掉、這個畫面還沒更新的待辦
  todos: [
    { id: 1, title: '買牛奶', dueDate: '', completed: false },
    { id: 2, title: '繳電費', dueDate: '2026-03-31', completed: true },
    { id: 3, title: '寄包裹', dueDate: '2026-03-09', completed: false, deletedByOther: true },
    { id: 4, title: '預約牙醫', dueDate: '2026-04-02', completed: false },
  ],
}

if (sessionStorage.getItem('samples') !== JSON.stringify(samples)) {
  sessionStorage.clear()
  sessionStorage.setItem('samples', JSON.stringify(samples))
}

const load = (key, fallback) => JSON.parse(sessionStorage.getItem(key)) ?? fallback
const save = (key, value) => sessionStorage.setItem(key, JSON.stringify(value))
