# 스펙업투게더

직업계고 학생이 공공기관 채용 공고를 전공에 맞게 찾고, 내 스펙과 비교해 자소서 초안까지 준비하는 웹 서비스입니다.

Next.js · Firebase(이메일 로그인, Firestore) · Claude API · 재정경제부 공공기관 채용정보 API

## 실행

```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev
```

## 배포 전에 할 일

1. **Firebase**: `firebase deploy --only auth,firestore:rules` (이메일 로그인과 보안 규칙 반영)
2. **Vercel 환경변수**: `DATA_GO_KR_API_KEY`, `ANTHROPIC_API_KEY` 등록 후 재배포

채용 API 키가 없거나 연결에 실패하면 가상의 예시 공고가 안내 문구와 함께 표시됩니다.
AI 기능은 로그인한 사용자만, 분석과 자소서를 합쳐 하루 10회까지 쓸 수 있습니다.
