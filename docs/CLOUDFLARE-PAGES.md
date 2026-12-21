# A1 FASHION Cloudflare Pages 배포

공개 주소는 **https://a1fashion.pages.dev**입니다. GitHub의 Cloudflare Pages 검사에서 `a1fashion` 프로젝트와 해당 커밋의 Preview 주소를 확인합니다. 별도 Workers 프로젝트 `a1`의 빌드 결과는 Pages 배포 상태와 구분합니다.

## 현재 Git 자동 업데이트

| 항목 | 값 |
| --- | --- |
| 서비스 | Cloudflare **Pages** |
| 소스 | 현재 A1 GitHub 저장소 |
| 프로젝트 | `a1fashion` |
| 운영 브랜치 | `main` |
| Framework preset | `None` |
| Build command | `node scripts/build-site.cjs` |
| Build output directory | `dist` |
| Root directory | 기본값 유지(저장소 루트) |

## 별도 Worker `a1`

저장소 루트의 `wrangler.jsonc`는 `Workers Builds: a1`용입니다. `main`은 Worker 실행 파일을 가리키고 `previews`는 분기별 미리보기 빌드를 위한 설정입니다. `pages_build_output_dir`를 추가하지 않습니다. Pages의 기존 빌드, Functions, 회원 인증과 데이터베이스는 계속 `a1fashion`에서 관리합니다.

Worker는 `GET`과 `HEAD`에 한해 아래 공개 화면으로 302 응답을 보냅니다. 쿼리와 입력 주소의 해시를 전달하지 않습니다. 다른 경로와 `/api` 요청에는 404를, 공개 경로의 다른 메서드에는 405를 반환합니다. 가격 모니터와 예약 작업은 실행하지 않습니다.

| Worker 경로 | 정식 사이트 도착 지점 |
| --- | --- |
| `/`, `/index.html` | [메인 화면](https://a1fashion.pages.dev/#main-content) |
| `/search` | [의류 추천](https://a1fashion.pages.dev/#shopping-search) |
| `/fitting`, `/fitting-studio`, `/fitting-studio.html` | [사진 분석과 가상 피팅](https://a1fashion.pages.dev/#main-fitting-studio) |

로컬에서 `node --test tests/preview-isolation.cjs`를 실행하고 설치된 Wrangler로 `wrangler deploy --dry-run`과 `wrangler versions upload --dry-run`을 확인합니다. GitHub에서 동일한 커밋의 Worker 빌드와 Pages 배포 결과를 각각 확인합니다. Worker만 복구해야 할 때는 Worker 배포 이력을 사용합니다.

기존 Git 통합을 유지하면 됩니다. 새 프로젝트나 유료 도메인을 만들 필요가 없습니다. 초기 연결이 필요한 경우 Pages 생성 전용 화면은 https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/pages 입니다. 일반 Create app 화면에서는 Workers 설정으로 들어갈 수 있습니다. 비밀번호·인증키를 채팅으로 보내지 않습니다.

## 무료 분석과 보호된 API

정적 화면과 기기 내 사진 분석은 인증·결제 없이 동작합니다. 운영 사이트가 `/api/policy`에서 `localFashionEnabled: true` 등 [공개 기능의 정책 조건](PUBLIC-BETA-PRODUCTION-READINESS.md)을 확인하면 로그인 없이 상품 검색, 체형 기반 추천, 허용된 상품의 2D 피팅과 판매처 링크를 사용할 수 있습니다. 이 경로에서 결제·자동 청구나 유료 AI 호출을 시작하지 않습니다. 계정 저장과 보호 API는 각 서버의 권한 검사를 따릅니다.

정적 빌드에는 공개 HTML, JS, CSS, 상품 자료, 허용된 사진, 기기 내 모델 및 라이선스를 넣습니다. 회원 기록, 비공개 카탈로그 원본, 서버 API 구현, 테스트, 개발 문서와 비밀값은 `dist/`에 복사하지 않습니다. 기존 출력은 이 빌드가 만든 표시를 확인한 뒤에만 교체합니다.

루트의 `functions/api/`는 Cloudflare Pages Functions로 빌드됩니다. 서버 모듈은 함수 의존성으로 묶이며 정적 자산이 아닙니다. 브라우저는 같은 출처의 `/api/auth/*`, `/api/membership`, `/api/recommendations`, `/api/global/*`를 호출합니다. Firebase 설정이 없으면 회원가입·로그인이 잠깁니다. 회원가입은 Firebase 설정만으로 연결할 수 있지만, 유료 추천과 글로벌 저장 기능에는 별도의 D1·유효한 구독 기록이 필요하며 설정이 없으면 해당 기능은 잠깁니다. 회원가입이 유료 가입이나 결제를 뜻하지 않습니다.

| 필요한 런타임 설정 | 역할 |
| --- | --- |
| `FIREBASE_PROJECT_ID` | Firebase의 정확한 프로젝트 ID. 무료 회원가입·로그인에 필요 |
| `FIREBASE_WEB_API_KEY` | 같은 Firebase 프로젝트의 웹 앱 API 키. 무료 회원가입·로그인에 필요 |
| D1 바인딩 `MEMBERSHIP_DB` | 유료 추천에서 조회할 결제 확인 구독 기록. 무료 가입에는 불필요 |

현재 정상 작동하는 Firebase 프로젝트·이메일 인증·승인 도메인·Cloudflare **Production**의 두 값을 유지합니다. 새 프로젝트를 만들거나 값을 교체하지 않습니다. 초기 연결 절차는 [iPad용 Firebase 설정 안내](FIREBASE-SETUP.md)에 있으며, 추후 설정 변경·운영 재배포는 운영자의 명시적 승인 뒤에만 진행합니다. 값이나 서비스 계정 비밀키를 채팅·공개 GitHub 파일에 넣지 않습니다. 회원가입에 관리자 비밀키나 D1은 필요하지 않습니다.

소유자가 Firebase 프로젝트를 생성하고 Cloudflare 운영 변수를 입력했지만, 소유자가 실제 운영 가입·로그인 성공을 확인했습니다. 언어별 이메일 수신과 재설정·탈퇴 동작은 별도로 확인합니다. 임의 설정이나 시험용 유료 회원을 운영 DB에 넣지 않습니다. 기존 외부 JWT 방식의 `AUTH_ISSUER`, `AUTH_AUDIENCE`, `AUTH_JWKS_URL`, 선택적인 `MEMBER_LOGIN_URL` 설정과 유료 구독 데이터베이스·검증된 결제 갱신 절차는 [서버 안내](../server/README.md)를 참고합니다. 이 작업 환경에서 Cloudflare 운영 변수·바인딩이나 유료 회원을 생성하지 않았습니다.

현재 선택한 Firebase 가입 흐름에는 Cloudflare Access를 추가할 필요가 없습니다. Access를 별도로 사용하는 경우 공개 홈페이지·사진 분석·회원가입·로그인 경로를 일괄 잠그지 않습니다. 기본 Pages Access 설정은 미리보기 보호이므로 운영 도메인과 세부 경로 정책은 공식 절차와 실제 적용 범위를 확인해야 합니다.

## 배포 전 승인과 Preview 분리

main 병합은 Git 통합 설정에 따라 운영 자동 배포를 유발할 수 있습니다. PR 생성과 운영 배포 승인을 구분하고, 승인 전에는 main 병합·운영 재배포·운영 변수 변경을 하지 않습니다. 프로젝트 `a1fashion`, 운영 브랜치 `main`, 위의 빌드 명령과 `dist` 출력 경로는 유지합니다.

Production과 Preview의 바인딩·변수를 별도로 확인합니다. Preview에 운영 `MEMBERSHIP_DB`를 재사용하지 않습니다. 격리된 시험 DB를 아직 승인·준비하지 않았다면 Preview는 DB 바인딩 없이 잠금/오류 안내만 확인하고 데이터 기능은 로컬 D1에서 검증합니다. 기존 회원을 시험 데이터로 복제하지 않습니다.

운영 회원에게 영향을 주지 않는 Preview에서는 운영 Firebase의 `FIREBASE_PROJECT_ID`와 `FIREBASE_WEB_API_KEY`도 연결하지 않습니다. D1 바인딩이 없어도 같은 Firebase 프로젝트를 사용하는 가입·인증 메일·비밀번호 재설정·탈퇴는 운영 인증 데이터에 작용할 수 있습니다. 별도로 승인된 격리 인증 환경이 없으면 Preview의 인증 변수는 미설정으로 두고, 회원 화면의 잠금 안내와 무료 분석만 확인합니다. 인증 흐름 전체는 로컬 테스트 대역으로 검증합니다. **기존 Production Firebase 변수와 회원은 그대로 유지합니다.**

추가 보호로 `*.a1fashion.pages.dev` 표준 Preview의 모든 API는 서버 미들웨어에서 503으로 차단합니다. 환경 변수·DB·원격 인증/AI·다음 핸들러를 사용하지 않으며 정적 화면과 기기 내 분석은 유지합니다. 이 보호는 환경별 바인딩을 확인한 것을 대신하지 않습니다. 현재 대시보드 캡처에는 환경 선택이 보이지 않으므로 위치를 추측해 기존 Firebase 설정을 삭제하지 않습니다. 실제 Preview URL을 확인할 때 이 제한과 503 응답도 확인합니다.

운영 D1 적용은 별도 승인 대상입니다. 대상 DB·현재 스키마·적용 이력·백업/복구를 확인하고, 기존 DB에 필요한 0001→0002→0003 SQL과 통합 AI 사용량용 `0004_ai_stylist_usage.sql`을 순서대로 한 번씩 검토합니다. 완전히 빈 DB는 `server/schema.sql` 다음 AI용 0004만 검토하며 전체 스키마와 기존 DB용 ALTER를 중복 적용하지 않습니다. 배포 승인만으로 DB 변경·실제 결제·이메일/SMS·상품 API·Cron 승인을 받은 것으로 해석하지 않습니다.

통합 검증 결과, 비용과 복구 절차는 [통합 릴리스 보고서](UNIFIED-RELEASE.md)를 참고합니다. GPT 기본값은 DEMO입니다. 실제 GPT 설정·키·사용량 상한은 승인 전 입력하지 않으며 기존 Production Firebase 설정은 유지합니다.

## 호스팅 비용과 제한

현재 코드의 빌드와 AI 분석에는 유료 API를 호출하지 않습니다. 이 변경으로 유료 플랜·결제 서비스·청구를 활성화하지 않습니다. Pages의 정적 자산과 Functions/D1에는 서로 다른 한도·과금 조건이 있으므로 실제 서버 연결 전에 계정의 무료 플랜과 현재 공식 제한을 확인합니다. 무제한 무료 운영이나 결제 수수료 0원을 보장하지 않습니다.

GitHub Pages는 회원가입·로그인·보호된 추천 API를 실행하지 않습니다. 해당 환경에서도 무료 분석만 동작하고 회원 기능과 추천은 잠깁니다. `_config.yml`은 서버 소스·테스트 등을 정적 사이트에서 제외합니다. 공개 Git 소스 자체를 비밀로 취급해서는 안 됩니다.

## 다른 배포 방식

대시보드 Direct Upload는 ZIP 정적 업로드가 가능하지만 이를 현재 Git 통합과 혼동하지 않습니다. 정적 ZIP만으로 회원가입·로그인·서버 함수·DB·구독 인증이 구성되지 않습니다. 자동 업데이트와 보호 API를 유지하려면 현재 Git 통합의 Pages 빌드를 사용합니다.

공식 자료:

- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/functions/get-started/
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/pages/functions/pricing/
