# 금 시세 AI 대시보드 (Gold Advisor AI)

React + Vite 프론트엔드와 Node.js(Express) 백엔드로 구성된 금 시세 조회·AI 추천 대시보드입니다.

---

## 프로젝트 실행 방법

**필요 환경**: Node.js 18+ (npm 포함)

### 1단계: 의존성 설치

```bash
# 루트 (프론트엔드)
npm install

# 백엔드 API 서버
cd server && npm install && cd ..
```

### 2단계: 백엔드 서버 실행 (터미널 1)

```bash
cd server
npm run dev
```

- **주소**: http://localhost:3001  
- `GET /api/market` → 시세 데이터  
- `GET /api/health` → 헬스체크  

서버가 떠 있는 상태에서 다음 단계로 진행하세요.

### 3단계: 프론트엔드 실행 (터미널 2)

**새 터미널**을 열고:

```bash
# 프로젝트 루트에서
npm run dev
```

- **주소**: http://localhost:8080  
- 브라우저에서 이 주소로 접속하면 대시보드가 열립니다.  
- `/api` 요청은 Vite 프록시를 통해 `http://localhost:3001`로 전달됩니다.

### 한 번에 실행 (선택)

두 터미널을 쓰기 번거롭다면, 한 터미널에서 백엔드를 백그라운드로 띄운 뒤 프론트만 포그라운드로 실행할 수 있습니다.

```bash
# 백엔드 백그라운드 실행 (Unix/Mac)
cd server && npm run dev &

# 프론트엔드 실행
npm run dev
```

---

## 최적화 (제거된 항목)

- **미사용 파일**: `App.css`, `NavLink.tsx`, `toaster.tsx`, `toast.tsx`, `use-toast.ts`(hooks + ui)
- **App 단순화**: React Query 제거(미사용), 토스트는 Sonner 하나만 사용
- **의존성 제거**: `@tanstack/react-query`, `@radix-ui/react-toast`

대시보드에서 사용하는 컴포넌트만 유지했으며, shadcn/ui의 나머지 컴포넌트는 추후 기능 추가 시 활용할 수 있도록 남겨 두었습니다.

---

## 기타 명령어

| 명령어 | 설명 |
|--------|------|
| `npm run build` | 프론트엔드 프로덕션 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과물 로컬 미리보기 |
| `npm run lint` | ESLint 검사 (src + server) |
| `npm run lint:fix` | ESLint 자동 수정 |
| `npm run test` | 테스트 실행 |

---

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
