# BTC 모의 매매 러너 (창을 꺼도 돌아갑니다)

브라우저 탭 없이 GitHub 서버가 15분마다 이 스크립트를 실행합니다. 모의(가상) 거래만 합니다. 실거래 기능은 없습니다.

## 설치 (이미 있는 저장소 `minetia/workflow` 에 넣기 — 새로 만들 필요 없음)
1. zip을 풀면 `.github` 폴더와 `btc-runner` 폴더가 나옵니다. 둘 다 저장소 **맨 위 폴더**에 올립니다. 기존 파일은 건드리지 않습니다. (이미 `.github/workflows`가 있으면 그 안에 `btc-probe.yml`, `btc-paper.yml` 두 파일만 추가됩니다.) 숨김 폴더 `.github`가 드래그로 안 올라가면 GitHub에서 Add file → Create new file 로 `.github/workflows/btc-paper.yml` 경로를 직접 만들어 내용을 붙여넣습니다.
2. 저장소 → Settings → Actions → General → **Workflow permissions: Read and write permissions** 선택 후 저장.
3. Actions 탭 → **BTC 시세 접속 확인** → Run workflow. 결과 로그에서 `bybit` 줄이 `200`이면 그대로 쓰면 됩니다.
   - `403`이면 Bybit가 GitHub 서버를 막은 것입니다. 이 경우 `okx` 줄이 `200`인지 봅니다 (러너가 자동으로 OKX로 넘어갑니다).
   - 둘 다 막히면 알려 주세요. 다른 방법(내 PC에서 `node run.mjs`를 15분마다 실행)으로 갑니다.
4. Actions 탭 → **BTC 모의 매매 러너** → Run workflow 로 한 번 실행해 보고, 이후에는 15분마다 자동 실행됩니다.

## 결과 보는 곳
- `btc-runner/paper/status.md` — 잔고, 포지션, 롱/숏 성적, 최근 기록
- `btc-runner/paper/trades.csv` — 거래 내역
- `btc-runner/paper/state.json` — 엔진 상태 (지우면 처음부터 다시 시작)

## 전략과 가정
- 4시간봉 StochRSI 신호 → 같은 4시간봉의 벽(OB)에 지정가 → 진입 후 ATR×2 익절, 반대 신호에 청산.
- 지정가 체결은 벽을 0.1% 뚫어야 체결로 인정, 수수료는 지정가 메이커 0.020%, 시장가 청산 테이커 0.055%.
- 과거 6.7년을 미래 정보 없이 돌린 결과 이 전략은 수익이 나지 않았습니다(거래당 −0.145%). 이 러너는 **실제로 앞으로도 그런지 확인하는 용도**입니다. `config.json`으로 옵션을 바꿀 수 있습니다 (`longOnly`, `trend`, `tpm`, `W`, `pen`).

## 한계
- 시세는 4시간봉 1000개(약 166일)만 받아 오므로 그보다 오래된 벽은 보지 못합니다 (앱과 같은 한계).
- GitHub은 60일 동안 저장소 활동이 없으면 예약 실행을 멈춥니다. 러너가 거래 변화 때마다 기록을 올리지만, 거래가 한동안 없으면 Actions 탭에서 다시 켜야 할 수 있습니다.
- 예약 실행은 몇 분씩 늦어질 수 있습니다. 4시간봉 전략에는 문제가 없습니다.
