// 생활관 대사(T-142). 고르는 계산은 talk.ts. id는 저장(Save.heard)에 남으므로 바꾸지 않는다
// 전투 이야기는 data.ts의 SOLDIER_INTRO·BRANCHES·ENEMY_GUIDE에 있는 규칙만 말한다. 수치는 바뀔 수 있어 적지 않는다
import type { CardKey } from './data'
import type { EliteId, MedalId } from './data-career'

export type Talker = 'park' | 'lee'
export const TALKERS: Record<Talker, { name: string; role: string }> = {
  park: { name: '박취사', role: '상병 · 취사병' },
  lee: { name: '이상병', role: '상병 · 저격수' },
}

// win부터 elite까지는 방금 있었던 일이라 먼저 말한다. 나머지는 지금 처지다. 함께 적으면 모두 맞아야 한다
export type TalkWhen = {
  win?: true // 직전 판을 이겼다
  lose?: true // 직전 판을 졌다
  streak?: number // 이만큼 연달아 졌다
  promoted?: number // 끝낸 전선이 꼭 이만큼이다(그 계급이 되었다)
  card?: CardKey // 이 병과가 열렸다
  medal?: MedalId
  elite?: true | EliteId // 정예 병과를 증명했다(true: 아무 정예나, id: 바로 그 정예)
  days?: readonly [number, number] // 남은 날
  done?: readonly [number, number] // 끝낸 전선 수
  front?: number // 이번에 나갈 전선
  runs?: number // 이만큼 싸웠다
}
export type Talk = { id: string; who: Talker; text: string; when?: TalkWhen }

export const TALK: readonly Talk[] = [
  // ---- 박취사: 무뚝뚝하지만 정이 많다 ----
  // 밥
  { id: 'p-eat', who: 'park', text: '밥 먹고 해야지. 취사병이 옆에 있으면 다들 버틴다.' },
  { id: 'p-calendar', who: 'park', text: '천 일? 난 달력 안 본다. 국이나 저어라.' },
  { id: 'p-second', who: 'park', text: '더 달라고 하면 더 준다. 남기면 다음부턴 반만 준다.' },
  { id: 'p-soup', who: 'park', text: '국이 싱겁다고? 네 땀이 짠 거다.' },
  { id: 'p-ladle', who: 'park', text: '이 국자, 나보다 짬이 높다. 함부로 만지지 마라.' },
  { id: 'p-rice', who: 'park', text: '밥은 뜸이 반이다. 사람도 그렇더라.' },
  { id: 'p-onion', who: 'park', text: '우는 거 아니다. 양파 깠다. 백 개 깠다.' },
  { id: 'p-ramen', who: 'park', text: '새벽에 끓인 라면이 제일 맛있지. 나한텐 비밀로 해라. 냄새 다 난다.' },
  { id: 'p-egg', who: 'park', text: '달걀은 한 사람에 하나다. 넌 신병이니까… 두 개 가져가라.' },
  { id: 'p-kimchi', who: 'park', text: '김치 없이는 안 싸운다는 놈이 있다. 그게 나다.' },
  { id: 'p-name', who: 'park', text: '이름이 박취사라 취사병 됐냐고? 그 얘기 백 번째다.' },
  { id: 'p-mom', who: 'park', text: '집에 전화는 했냐. 밥 잘 먹는다고 해라. 그거면 된다.' },
  { id: 'p-cold', who: 'park', text: '식은 밥도 같이 먹으면 먹을 만하다. 혼자 먹지 마라.' },
  { id: 'p-potato', who: 'park', text: '감자 깎아 봤냐. 총 닦는 것보다 어렵다.' },
  // 전투
  { id: 'p-front', who: 'park', text: '제설병 뒤에 취사병을 세워라. 맞는 사람이 있어야 치료도 있지.' },
  { id: 'p-supply', who: 'park', text: '짬밥 안 되는 소리 그만하고, 보급부터 챙겨라.' },
  { id: 'p-near', who: 'park', text: '난 바로 옆 사람만 챙긴다. 멀리 두고 굶기지 마라.' },
  { id: 'p-team', who: 'park', text: '의무병이나 화학병이랑 같이 세워라. 다친 놈들이 빨리 돌아온다.' },
  { id: 'p-merge', who: 'park', text: '같은 병과를 겹치면 계급이 오른다. 여럿보다 하나를 키울 때도 있다.' },
  { id: 'p-cover', who: 'park', text: '빨간 조준이 여럿 뜨면 전원 엄폐다. 숟가락 놓고 엎드려라.' },
  { id: 'p-sand', who: 'park', text: '모래주머니 뒤에 서라. 밥상도 벽 쪽이 편하잖냐.' },
  { id: 'p-dog', who: 'park', text: '군견은 빠르다. 제설병을 맨 앞에 세워 밀어내라. 간식 주지 말고.' },
  { id: 'p-k9', who: 'park', text: 'K9은 아끼다 국 된다. 한 줄에 몰렸을 때 불러라.' },
  // 사는 이야기
  { id: 'p-after', who: 'park', text: '전역하면 국밥집 차릴 거다. 넌 평생 반값이다. 공짜는 아니고.' },
  { id: 'p-dream', who: 'park', text: '꿈에서도 밥을 푼다. 꿈인데 줄이 더 길다.' },
  { id: 'p-lee', who: 'park', text: '이상병? 말은 없어도 밥은 두 그릇 먹는다.' },
  { id: 'p-snow', who: 'park', text: '창밖에 눈 온다고 좋아하지 마라. 저거 다 네가 치운다.' },
  { id: 'p-sleep', who: 'park', text: '졸리면 자라. 밥때 되면 깨워 준다.' },
  { id: 'p-locker', who: 'park', text: '네 관물대는 왼쪽 맨 아래다. 사진이라도 하나 붙여 놔라.' },
  // 지금 처지
  { id: 'p-new', who: 'park', text: '첫날부터 비상이라니. 넌 밥복은 있는데 날복이 없다.', when: { days: [901, 1000] } },
  { id: 'p-d900', who: 'park', text: '벌써 그만큼 지났냐. 밥은 꼬박꼬박 먹었나 보다.', when: { days: [601, 900] } },
  { id: 'p-half', who: 'park', text: '반 넘게 왔다. 국도 반쯤 끓었을 때가 제일 조심할 때다.', when: { days: [301, 500] } },
  { id: 'p-short', who: 'park', text: '얼마 안 남았다고 뛰지 마라. 뜨거운 냄비는 천천히 옮긴다.', when: { days: [1, 200] } },
  { id: 'p-gate', who: 'park', text: '위병소가 뚫리면 다음은 취사장이다. 난 냄비를 못 버린다.', when: { front: 0 } },
  { id: 'p-hill', who: 'park', text: '눈마루에는 밥이 가다가 언다. 그래도 보낸다.', when: { front: 1 } },
  { id: 'p-bridge', who: 'park', text: '안개천은 비가 온다. 국에 물 탄 거 아니다. 비다.', when: { front: 2 } },
  { id: 'p-fence', who: 'park', text: '이번엔 우리가 나아간다며. 솥도 들고 따라간다.', when: { front: 3 } },
  { id: 'p-buffer', who: 'park', text: '완충지대라. 끝나면 거기서 다 같이 밥 한번 먹자.', when: { front: 4 } },
  { id: 'p-regular', who: 'park', text: '너 이제 단골이다. 숟가락에 이름 써 놨다.', when: { runs: 30 } },
  // 방금
  { id: 'p-win1', who: 'park', text: '이겼다며. 오늘은 고기 넣었다. 떠들지 말고 먹어.', when: { win: true } },
  { id: 'p-win2', who: 'park', text: '살아서 왔으면 됐다. 손 씻고 와라.', when: { win: true } },
  { id: 'p-win3', who: 'park', text: '이길 줄 알고 밥 넉넉히 했다. 아니, 원래 많이 한다.', when: { win: true } },
  { id: 'p-lose1', who: 'park', text: '졌어도 밥은 먹는다. 앉아라.', when: { lose: true } },
  { id: 'p-lose2', who: 'park', text: '뚫렸으면 다시 막으면 된다. 솥도 태워 봐야 는다.', when: { lose: true } },
  { id: 'p-lose3', who: 'park', text: '표정이 왜 그러냐. 국 식는다. 먹고 다시 가라.', when: { lose: true } },
  { id: 'p-streak', who: 'park', text: '연달아 졌다고? 편성을 바꿔 봐라. 반찬도 매일 바꾼다.', when: { streak: 3 } },
  { id: 'p-rank1', who: 'park', text: '일병 됐네. 이제 감자 깎을 자격이 생겼다.', when: { promoted: 1 } },
  { id: 'p-rank2', who: 'park', text: '상병이라. 나랑 맞먹겠다 이거지. 밥은 내가 푼다.', when: { promoted: 2 } },
  { id: 'p-rank3', who: 'park', text: '병장님 오셨습니까. …이 말 한 번만 해 준다.', when: { promoted: 3 } },
  { id: 'p-rank4', who: 'park', text: '분대장이면 분대원 밥부터 챙겨라. 넌 마지막에 먹고.', when: { promoted: 4 } },
  { id: 'p-rank5', who: 'park', text: '전역 축하한다. 마지막 밥이다. …천천히 먹어라.', when: { promoted: 5 } },
  { id: 'p-cook', who: 'park', text: '이제 전장에도 취사병이 간다. 앞줄 바로 뒤에 세워 줘라.', when: { card: 'cook' } },
  { id: 'p-medic', who: 'park', text: '의무병이 왔다. 쓰러져도 일으켜 준다. 밥은 내가 먹이고.', when: { card: 'medic' } },
  { id: 'p-medal', who: 'park', text: '훈장 받았냐. 관물대에 걸어라. 냄비 옆 말고.', when: { medal: 'first' } },
  { id: 'p-comeback', who: 'park', text: '졌던 데서 이겼다며. 그게 진짜 맛이다.', when: { medal: 'comeback' } },
  { id: 'p-elite', who: 'park', text: '정예가 따라온다고? 네가 잘하니까 오는 거다. 밥값 했다.', when: { elite: true } },
  { id: 'p-commando1', who: 'park', text: '특임대원이 밥 먹으러 왔다. 발소리가 없어서 국 쏟을 뻔했다.', when: { elite: 'commando' } },
  { id: 'p-commando2', who: 'park', text: '하나도 안 내줬다며. 특임대원이 네 옆자리를 달라더라.', when: { elite: 'commando' } },
  { id: 'p-shingung1', who: 'park', text: '신궁이라길래 활 쏘는 줄 알았다. 하늘을 보는 사람이더라.', when: { elite: 'shingung' } },
  { id: 'p-shingung2', who: 'park', text: '신궁 사수는 밥 먹을 때도 하늘을 본다. 국에 비친 하늘까지.', when: { elite: 'shingung' } },
  { id: 'p-k91', who: 'park', text: '자주포가 네 말을 듣는다고? 난 압력솥도 겨우 다룬다.', when: { elite: 'k9' } },
  { id: 'p-k92', who: 'park', text: '그 포가 쏘면 냄비 뚜껑이 춤춘다. 쏘기 전에 말 좀 해라.', when: { elite: 'k9' } },
  { id: 'p-ugv1', who: 'park', text: '무인 차량은 밥을 안 먹는다. 편한데, 좀 서운하다.', when: { elite: 'ugv' } },
  { id: 'p-ugv2', who: 'park', text: '무인 차량에 국통 실어 봤다. 한 방울도 안 흘리더라.', when: { elite: 'ugv' } },
  { id: 'p-heli1', who: 'park', text: '헬기가 널 보고 내려왔다며. 빨래 다 날아갔다. 그래도 축하한다.', when: { elite: 'heli' } },
  { id: 'p-heli2', who: 'park', text: '저 헬기, 아무나 부른다고 오는 거 아니다. 네가 불러서 왔다.', when: { elite: 'heli' } },

  // ---- 이상병: 말수 적은 저격수 ----
  // 전투
  { id: 'l-pierce', who: 'lee', text: '저격은 관통이다. 한 줄로 세워 놓고 쏴라.' },
  { id: 'l-range', who: 'lee', text: '사거리 안이면 어느 방향이든 쏜다. 대각선도 된다.' },
  { id: 'l-back', who: 'lee', text: '적이 가까워지면 쏘기 전에 먼저 물러서라.' },
  { id: 'l-row', who: 'lee', text: '저격수는 맨 뒷줄이다. 앞은 다른 사람이 막는다.' },
  { id: 'l-commander', who: 'lee', text: '지휘관부터 쏜다. 그자 곁의 적은 빨라진다.' },
  { id: 'l-aim', who: 'lee', text: '빨간 조준이 뜨면 그 적을 눌러라. 끊긴다.' },
  { id: 'l-focus', who: 'lee', text: '적을 누르면 다 같이 그쪽을 쏜다. 아껴서 눌러라.' },
  { id: 'l-signal', who: 'lee', text: '통신병이 함께 서면 지휘력이 빨리 찬다. 나는 조용해서 좋고.' },
  { id: 'l-shield', who: 'lee', text: '방패병은 기관총이 멈춰 세운다. 대전차병은 방패째 뚫고.' },
  { id: 'l-mine', who: 'lee', text: '제설병이 밀고, 지뢰가 받는다. 좋은 순서다.' },
  { id: 'l-mortar', who: 'lee', text: '박격포는 가까운 적을 못 쏜다. 맨 뒤에 둬라.' },
  { id: 'l-sapper', who: 'lee', text: '폭파조는 모래주머니를 노린다. 달려올 때 눌러라.' },
  // 말수 적은 이야기
  { id: 'l-breath', who: 'lee', text: '숨 한 번. 방아쇠 한 번. 그게 전부다.' },
  { id: 'l-quiet', who: 'lee', text: '…방금 그건 인사였다.' },
  { id: 'l-window', who: 'lee', text: '창가 자리는 바람이 보인다. 그래서 좋다.' },
  { id: 'l-star', who: 'lee', text: '오늘 별이 밝다. 쏘기엔 좋고, 숨기엔 나쁘다.' },
  { id: 'l-letter', who: 'lee', text: '편지는 세 줄이면 된다. 잘 있다. 밥 먹는다. 곧 간다.' },
  { id: 'l-park', who: 'lee', text: '박취사 밥은 맛있다. 본인한테는 말하지 마라.' },
  { id: 'l-after', who: 'lee', text: '전역하면 사진을 찍을 거다. 이번엔 방아쇠 말고 셔터.' },
  { id: 'l-bird', who: 'lee', text: '조준경으로 새를 봤다. 쏘지 않았다. 예뻤다.' },
  { id: 'l-wait', who: 'lee', text: '저격수 일의 대부분은 기다리는 거다. 전역도 그렇다.' },
  { id: 'l-sock', who: 'lee', text: '양말은 두 켤레 챙겨라. 이건 전술이다.' },
  { id: 'l-photo', who: 'lee', text: '관물대에 사진 한 장은 둬라. 돌아갈 곳이 보인다.' },
  // 지금 처지
  { id: 'l-new', who: 'lee', text: '신병. 떨리면 정상이다. 나도 그랬다.', when: { days: [901, 1000] } },
  { id: 'l-d800', who: 'lee', text: '눈빛이 달라졌다. 이제 멀리 본다.', when: { days: [501, 900] } },
  { id: 'l-half', who: 'lee', text: '반을 지났다. 남은 쪽이 더 짧다.', when: { days: [201, 500] } },
  { id: 'l-short', who: 'lee', text: '끝이 보이면 숨이 빨라진다. 천천히.', when: { days: [1, 200] } },
  { id: 'l-gate', who: 'lee', text: '위병소는 길이 곧다. 저격하기 좋은 곳이다.', when: { front: 0 } },
  { id: 'l-hill', who: 'lee', text: '눈마루는 바람이 세다. 눈 말고 귀로도 봐라.', when: { front: 1 } },
  { id: 'l-bridge', who: 'lee', text: '다리는 하나다. 적도 그걸 안다.', when: { front: 2 } },
  { id: 'l-fence', who: 'lee', text: '이제 우리가 나아간다. 뒤는 내가 본다.', when: { front: 3 } },
  { id: 'l-buffer', who: 'lee', text: '마지막이다. 총을 내려놓을 준비도 해 둬라.', when: { front: 4 } },
  { id: 'l-old', who: 'lee', text: '자주 온다. …나쁘지 않다.', when: { runs: 30 } },
  // 방금
  { id: 'l-win1', who: 'lee', text: '봤다. 잘 막았다.', when: { win: true } },
  { id: 'l-win2', who: 'lee', text: '이겼군. 탄피는 주워 왔나.', when: { win: true } },
  { id: 'l-lose1', who: 'lee', text: '빗나갈 수도 있다. 다음 발이 중요하다.', when: { lose: true } },
  { id: 'l-lose2', who: 'lee', text: '어느 열이 뚫렸는지 봐라. 다음엔 거기부터 막는다.', when: { lose: true } },
  { id: 'l-streak', who: 'lee', text: '같은 자리에서 계속 빗나가면, 자리를 옮긴다.', when: { streak: 3 } },
  { id: 'l-rank1', who: 'lee', text: '일병. 작대기 하나가 무겁지.', when: { promoted: 1 } },
  { id: 'l-rank2', who: 'lee', text: '같은 상병이군. 옆자리 비워 뒀다.', when: { promoted: 2 } },
  { id: 'l-rank3', who: 'lee', text: '병장. 이제 네 등을 보고 따라온다.', when: { promoted: 3 } },
  { id: 'l-rank4', who: 'lee', text: '분대장. 명령해라. 쏜다.', when: { promoted: 4 } },
  { id: 'l-rank5', who: 'lee', text: '가라. 뒤돌아보지 말고. …사진 보내라.', when: { promoted: 5 } },
  { id: 'l-mg', who: 'lee', text: '기관총이 왔다. 시끄럽지만, 적이 멈춘다.', when: { card: 'mg' } },
  { id: 'l-antitank', who: 'lee', text: '대전차병이다. 장갑차는 그쪽 몫으로 남겨 둬라.', when: { card: 'antitank' } },
  { id: 'l-signal2', who: 'lee', text: '통신병이 왔군. 센 병사들 사이에 세워라.', when: { card: 'signal' } },
  { id: 'l-counter', who: 'lee', text: '조준을 그렇게 많이 끊었다고. 눈이 좋다.', when: { medal: 'counter' } },
  { id: 'l-intact', who: 'lee', text: '저지선을 하나도 안 내줬다. 나도 못 해 봤다.', when: { medal: 'intact' } },
  { id: 'l-elite', who: 'lee', text: '정예가 널 인정했다. 흔한 일이 아니다.', when: { elite: true } },
  { id: 'l-commando1', who: 'lee', text: '특임대원과 걷는군. 이제 네 뒤는 걱정 안 한다.', when: { elite: 'commando' } },
  { id: 'l-commando2', who: 'lee', text: '그 사람 섬광탄은 조준을 끊는다. 던지면 눈 감아라.', when: { elite: 'commando' } },
  { id: 'l-shingung1', who: 'lee', text: '신궁 사수. 나는 땅을 보고, 그쪽은 하늘을 본다. 좋은 짝이다.', when: { elite: 'shingung' } },
  { id: 'l-shingung2', who: 'lee', text: '떠 있는 건 그쪽에 맡겨라. 그 사람은 안 놓친다.', when: { elite: 'shingung' } },
  { id: 'l-k91', who: 'lee', text: '자주포를 움직이는 신병이라. 처음 봤다.', when: { elite: 'k9' } },
  { id: 'l-k92', who: 'lee', text: '멀리서 울리면 다들 네 이름을 말한다.', when: { elite: 'k9' } },
  { id: 'l-ugv1', who: 'lee', text: '무인 차량은 숨도 안 쉰다. 저격수로는 부럽다.', when: { elite: 'ugv' } },
  { id: 'l-ugv2', who: 'lee', text: '그 차가 앞에 서면 사람이 덜 다친다. 잘 데려왔다.', when: { elite: 'ugv' } },
  { id: 'l-heli1', who: 'lee', text: '하늘에서 네 편이 내려온다. 나도 한참 올려다봤다.', when: { elite: 'heli' } },
  { id: 'l-heli2', who: 'lee', text: '다섯 번째 자리까지 채울 줄은 몰랐다. …대단하다.', when: { elite: 'heli' } },
]
