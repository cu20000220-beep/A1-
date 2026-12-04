# A1 FASHION — 남은 완성 작업을 위한 코덱스 지시문

작성일: 2026-12-03 (한국 시간). 대상 저장소: https://github.com/cu20000220-beep/A1- , 운영 사이트: https://a1fashion.pages.dev/ .

## 먼저 확인할 것

현재 main의 무료 공개 흐름은 요청 후 의류 추천, 사진의 실제 기준점 분석, 동의한 비율로 만든 추정 아바타, 선택한 원본 의류의 기기 내 2D 배치입니다. 실제 GPT 상담, 사용자의 신체를 그대로 복원한 3D 아바타, 생성형 자연스러운 착장 결과가 완성되었다고 보고하지 마세요. 문서·테스트·미리보기 화면만으로 실제 추론이나 운영 반영이 완료된 것으로 판단하지 마세요.

기존 작업 파일을 보존하고 최신 main과 열린 PR의 차이를 먼저 확인하세요. 이미 반영된 체형 분석 복구, 요청 기반 추천, 다른 상품 보기, 검정 티셔츠 사이즈 옵션, Royal 파란 티셔츠 원본, 공개 해외 검색을 다시 구현하거나 오래된 PR로 덮어쓰지 마세요. 현재 공개 상품 사진은 두 디자인이며, 검정의 일곱 사이즈와 파란색 Medium을 합쳐 사진 연결 옵션은 여덟 개입니다. 여덟 종류의 옷으로 보고하지 마세요.

## 1. 실제 GPU 환경과 생성형 피팅 실행

사용자가 실행한 PC/작업 환경의 OS, GPU 모델, VRAM, Python 버전, CUDA 사용 가능 여부를 먼저 직접 확인하세요. 다른 Linux 컨테이너의 GPU 부재를 사용자 Windows PC의 상태로 보고하지 마세요. 원격 GPU 서비스의 새 구매·충전은 하지 마세요.

`scripts/local-tryon/README.md`, `scripts/local-tryon/upstream-lock.json`, `docs/FASHN-LOCAL-EVALUATION.md`를 읽고 이미 있는 실행 도구를 사용하세요. Python은 상위 프로젝트가 문서화한 3.10–3.12 범위에서 별도 환경을 사용하세요. CUDA/PyTorch/ONNX Runtime은 실제 장치에 맞는 공식 조합을 확인하세요. CPU·GPU ONNX 패키지나 두 OpenCV 패키지를 한 환경에 동시에 설치하지 마세요.

필수 파일은 공식 FASHN VTON v1.5 `model.safetensors`, DWPose `yolox_l.onnx`, `dw-ll_ucoco_384.onnx` 세 개입니다. 잠금 파일의 경로와 SHA-256을 검증하세요. 접근이 거부되면 해당 다운로드를 멈추고 구체적으로 보고하세요. 프록시 변경, 접근 제어 우회, 검증 해제는 하지 마세요. 이 제한된 flat-lay 경로에는 별도 human-parser 모델이 필요하지 않습니다.

아래는 Windows PowerShell에서 A1 저장소 루트를 작업 위치로 사용하는 명령입니다. 이미 폴더나 실행 결과가 있으면 덮어쓰지 말고 상태를 확인하세요.

```powershell
py -3.12 -m venv C:\A1Local\.venv
$A1Python = 'C:\A1Local\.venv\Scripts\python.exe'
& $A1Python -m pip install -r .\scripts\local-tryon\requirements-base.txt
```

실제 GPU에 맞는 PyTorch와 ONNX Runtime 설치는 공식 설치 안내를 확인한 다음 진행하세요. 위 명령만으로 CUDA 설치가 끝났다고 간주하지 마세요.

공식 상위 소스를 처음 받는 경우:

```powershell
git -c core.autocrlf=false clone https://github.com/fashn-AI/fashn-vton-1.5.git C:\A1Local\fashn-upstream
git -C C:\A1Local\fashn-upstream -c core.autocrlf=false checkout 7c0f10af3f91ad4048fe9729c470a13ef905d25a
& $A1Python -B .\scripts\local-tryon\local_tryon.py prepare --upstream-source C:\A1Local\fashn-upstream --destination C:\A1Local\fashn-flat-lay
& $A1Python -B .\scripts\local-tryon\local_tryon.py preflight --engine-dir C:\A1Local\fashn-flat-lay --weights-dir C:\A1Local\weights --device cuda
```

잠금 검증은 정확한 파일 바이트를 비교합니다. 상위 소스와 A1 `scripts/local-tryon/patches/*.py`는 LF를 유지하세요. CRLF 변환으로 해시가 달라졌다면 기존 작업을 보존한 별도 체크아웃에서 원본 LF를 복원하세요. 해시 목록이나 검증기를 바꾸어 통과시키지 마세요. `inputs.json`은 UTF-8 BOM 없이 저장하세요.

첫 실행은 개인정보가 없는 정면의 한 사람 공개 아바타 이미지와 이용 근거가 확인된 원본 의류를 사용하세요. 여러 인물이 있는 contact sheet, 사용자 개인 사진, 입력값 자리표시자는 첫 검증 입력으로 쓰지 마세요. 입력의 실제 SHA-256을 구하고 README의 `a1.local-tryon-inputs.v1` 형식에 기록하세요.

검정 원본: `assets/catalog-images/wikimedia-144573623-330289193.jpg`, SHA-256 `fd63407ff8149728f192d2a9222d61163db58207c89598e8edf38bf339d47bd6`. Wikimedia Commons, Daniel Furon under contract for the Wikimedia Foundation, CC BY-SA 3.0. 촬영 사이즈는 미확인입니다. 입력 원본 바이트를 유지하세요.

```powershell
& $A1Python -B .\scripts\local-tryon\local_tryon.py run --engine-dir C:\A1Local\fashn-flat-lay --weights-dir C:\A1Local\weights --device cuda --inputs C:\A1Local\inputs\inputs.json --output-dir C:\A1Local\runs\trial-001 --steps 30 --seed 42 --timeout-seconds 600
```

`preflight: ready`는 실제 생성 완료가 아닙니다. 출력 manifest에서 `status=completed`, `generated=true`, `actualInference=true`, 같은 run ID와 실제 결과 파일 SHA-256 일치를 모두 확인하세요. 실제 생성 이미지·소요 시간·GPU 메모리 수치와 실행 환경을 보고하세요. 실패하면 blocked/failed/timed_out 등 실제 상태를 유지하고 필요한 항목만 보고하세요. 원본, 단순 합성, 고정 샘플을 생성 결과로 대체하지 마세요.

## 2. 자연스러움 검토와 웹 연동

실제 결과를 원본 의류와 나란히 보고 색, 로고, 목선, 봉제선, 어깨, 소매, 겨드랑이, 가림 관계, 인체 비율 보존을 항목별로 검토하세요. 한 벌·한 체형만 통과하면 완료하지 말고 두 번째 승인된 의류/공개 체형으로 확인하세요. 2D 생성 이미지는 정확한 사이즈 판정이나 3D 의복 물리 검증이 아닙니다.

현재 준비된 실행 도구는 로컬 평가이며 사이트와 연결된 생성 서비스가 아닙니다. 품질을 통과하면 같은 저장소에 테스트 가능한 작업 생성·상태·취소·결과 표시 흐름을 구현하고, 실행 시간을 명확히 보여주세요. 기존 기기 내 2D 기능은 계속 사용할 수 있게 유지하세요. 개인 사진 외부 전송은 별도 목적·보관·삭제·이용자 동의와 실제 배포 환경을 확인하기 전 활성화하지 마세요. 모델 약관과 이미지 이용 조건이 웹 서비스 사용까지 허용하는지도 확인하세요.

## 3. 실제 AI 스타일리스트 연결 상태

`server/openai-stylist.mjs`와 실제 서버 readiness를 확인하세요. 현재 코드의 모델 식별자·키·live 모드·예산 제한·DB 의존성을 목록으로 보고하고, 확인되지 않은 값을 추측하여 활성화하지 마세요. API 키는 서버 비밀값으로만 취급하고 채팅·프런트엔드·공개 GitHub에 기록하지 마세요.

ChatGPT/Codex 업그레이드만으로 이 사이트의 외부 AI 호출이 연결됐다고 판단하지 마세요. 계정에서 사용 가능한 API 크레딧 혜택 또는 승인된 서비스 연동이 있는지 실제 상태를 확인하세요. 자격·연결·크레딧 지급을 확인하지 않고 무료라고 약속하지 마세요. 기존 승인·비용 한도 안에서 연결할 수 있는 경우에만 한 번의 실제 상담 성공과 오류·초과 사용 제한을 검증하세요. 회원 DB·Firebase·결제·자동 충전·유료 활성화 설정은 이 작업에서 임의로 바꾸지 마세요.

### 조건 변경을 검증하는 비용 없는 모의 검사

정식 브라우저는 기기 내 규칙 기반 상담만 호출하므로 서버 설정만 켜도 화면이 바뀌지 않습니다. 기존 서버도 정해진 조언·질문·상품 ID만 고를 수 있으며, 아래 검사는 그 서버를 공개 화면에 연결하는 변경이 아닙니다.

`node --test tests/stylist-intent-proof.cjs`로 실제 A1 상품 자료와 **모의 조건 응답**을 함께 검증합니다. 검정 티셔츠 XL(330289201)에서 “사이즈 M으로”는 검정 M(330289195)으로 연결됩니다. “검정 말고 네이비”는 조건을 유지한 채 A1 안에서 후보 없음으로 남습니다. 모델 역할은 제한된 조건을 확인하는 것뿐이며 상품 링크·가격·재고를 만들지 않습니다. 검사는 현재 규칙으로 해석 가능한 색상·사이즈만 다루며 새로운 자연어 능력이나 실제 GPT를 입증하지 않습니다. 이 경로는 공개 빌드에 없고 사진·비율·상담 원문·회원 데이터도 모의 선택기에 전달하지 않습니다.

`node tests/workerd-stylist.cjs`의 별도 시험 경로에서 같은 결과와 외부 호출·사용량 예약 0회도 확인할 수 있습니다. 실제 연결의 다음 검증은 승인된 테스트 환경에서 텍스트 전송 동의를 분리하고, 허용된 응답이 기존 A1 상품 카드로 이어지는지 보는 것입니다. 기기 내 추천을 기본으로 유지하며, 사진·체형 비율·회원 정보나 검증되지 않은 상품을 보내거나 반영하지 마세요.

## 4. 운영 완료 기준과 보고

운영 주소 https://a1fashion.pages.dev/ 에서 실제 다음 흐름을 확인하세요.

- 첫 화면에는 요청하지 않은 의류를 표시하지 않는다.
- 검정 티셔츠 XL은 variant 330289201, 2XL은 330289203으로 연결된다. 파란 티셔츠 Medium은 217722762이다. 파란 셔츠 요청을 흰 셔츠로 대체하지 않는다.
- 다른 상품 요청은 앞선 조건을 유지하고 같은 후보를 반복하지 않는다.
- 공개 예제 사진의 실제 분석 결과와 명시적 동의를 거친 추정 아바타·피팅 흐름을 확인한다. iPad/Safari 실기기 확인 여부는 별도로 적는다.
- 선택한 원본 상품과 피팅 이미지, 구매 URL이 일치한다. Royal 파란 사진에는 검정 윤곽을 자동 재사용하지 않는다.
- 지우기 후 사진·분석·추천·아바타 상태가 사라진다.
- 공개 해외 검색은 회원 DB 오류 없이 동작하고, 비교 자료가 부족하면 그 이유를 안내한다.

기존 Cloudflare Pages 프로젝트 `a1fashion`, main, `node scripts/build-site.cjs`, 출력 `dist`를 유지하세요. 별도 Workers `a1`의 실패를 Pages 사이트 배포 실패로 혼동하지 마세요. 최신 커밋의 검사 성공, 해당 커밋으로 만들어진 Pages 배포, 실제 운영 화면을 함께 확인하세요. 미리보기 주소만 보고 운영 업데이트가 완료됐다고 하지 마세요.

최종 보고는 '운영에서 확인 완료 / 실제 실행까지 완료 / 아직 막힌 항목'을 분명히 하고, 사용자에게 필요한 행동은 환경·파일·계정 등 구체적인 한 가지 단위로 적으세요. 새 사이트를 만들거나 기존 작업을 전부 다시 시작하지 마세요.
