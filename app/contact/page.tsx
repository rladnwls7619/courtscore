import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';

export const metadata: Metadata = {
  title: '문의 — 코트스코어',
  description:
    '코트스코어 오류 제보, 기능 제안, 데이터 삭제, 광고·제휴 문의는 rladnwls7619@gmail.com으로 보내 주세요. 확인 후 1~2일 안에 회신합니다.',
  alternates: { canonical: '/contact' },
};

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: '점수가 다른 폰에 안 보여요.',
    a: '두 폰이 같은 방 코드로 접속했는지, 화면 위에 ‘실시간’ 표시가 켜져 있는지 확인해 주세요. 연결이 끊겼다면 화면을 아래로 당겨 새로고침하면 다시 맞춰집니다.',
  },
  {
    q: '방 코드를 잊어버렸어요.',
    a: '홈 화면의 ‘이 폰에서 최근에 연 방’에서 다시 열 수 있습니다. 다른 폰에서 코드를 모르면 그 방에는 들어갈 수 없으니, 진행자에게 코드를 물어보세요.',
  },
  {
    q: '카메라가 안 열려요.',
    a: '카카오톡·인스타그램 같은 앱 안의 브라우저는 카메라를 막는 경우가 많습니다. 사파리나 크롬에서 주소를 직접 열고, 주소창의 자물쇠(또는 ⓘ)에서 카메라를 허용해 주세요.',
  },
  {
    q: '경기 기록이 저장되나요?',
    a: '서버에 쌓아 두지 않습니다. 기록은 경기 중 연결된 폰 사이로만 오가고, 같은 폰에서 다시 열 수 있도록 그 기기의 저장소에만 남습니다.',
  },
  {
    q: '설치해야 하나요?',
    a: '아니요. 브라우저에서 링크만 열면 됩니다. 폰 홈 화면에 추가하면 주소창 없는 전체 화면으로 열려 전광판처럼 쓰기 좋습니다.',
  },
];

export default function ContactPage() {
  return (
    <LegalPage
      title="문의"
      lead="오류 제보, 기능 제안, 기록 삭제 요청, 광고·제휴 문의를 이 메일로 받습니다. 보통 1~2일 안에 답장합니다."
    >
      <h2>이메일</h2>
      <p>
        <a href="mailto:rladnwls7619@gmail.com">rladnwls7619@gmail.com</a>
      </p>
      <p>제목 앞에 [코트스코어]를 붙여 주시면 더 빨리 확인합니다.</p>

      <h2>이런 내용을 보내 주세요</h2>
      <ul>
        <li>
          <strong>오류 제보</strong> — 무슨 일이 있었는지, 사용한 폰과 브라우저(예: 아이폰 사파리, 갤럭시 크롬), 종목과 방 코드,
          가능하면 화면 캡처를 함께 보내 주세요.
        </li>
        <li>
          <strong>점수·기록 관련</strong> — 잘못 기록된 부분과 그 경기의 종목·설정(쿼터 시간, 세트 목표 점수)을 알려 주세요.
        </li>
        <li>
          <strong>데이터 삭제</strong> — 서버에는 경기 기록을 보관하지 않지만, 기기에 남은 기록은 브라우저의 사이트 데이터 삭제로
          바로 지울 수 있습니다. 그 밖에 지워야 할 정보가 있다고 판단되면 알려 주세요.
        </li>
        <li>
          <strong>기능 제안</strong> — 다뤄 줬으면 하는 종목, 필요한 기록 항목, 쓰기 불편한 점 모두 환영합니다.
        </li>
        <li>
          <strong>광고·제휴</strong> — 광고는 Google AdSense가 게재하며 특정 광고의 노출은 서비스에서 정할 수 없습니다. 부적절한
          광고를 보셨다면 화면 캡처와 함께 알려 주세요.
        </li>
      </ul>

      <h2>자주 묻는 질문</h2>
      {FAQ.map((item) => (
        <div key={item.q}>
          <p>
            <strong>Q. {item.q}</strong>
          </p>
          <p>A. {item.a}</p>
        </div>
      ))}

      <h2>운영</h2>
      <p>
        운영: 김우진 · 서비스: 코트스코어(courtscore-live.vercel.app) · 개인정보 처리: <a href="/privacy">개인정보처리방침</a> ·
        이용 조건: <a href="/terms">이용약관</a>
      </p>
    </LegalPage>
  );
}
