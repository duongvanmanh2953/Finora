#!/usr/bin/env bash

# Tự động chuyển sang bash nếu người dùng chạy bằng "sh build.sh"
if [ -z "$BASH_VERSION" ]; then
  exec bash "$0" "$@"
fi

set -e

# ==============================================================================
#                 FINORA / TÍCH SẢN — SCRIPT BUILD & TRIỂN KHAI
# ==============================================================================

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

# Nạp cấu hình deploy cục bộ (không commit .env); giữ giá trị đã có từ shell/CI.
if [ -f ".env" ]; then
  CLOUDFLARE_TUNNEL_TOKEN_FROM_ENV="${CLOUDFLARE_TUNNEL_TOKEN-}"
  set -a
  # shellcheck disable=SC1091
  . ".env"
  set +a
  if [ -n "$CLOUDFLARE_TUNNEL_TOKEN_FROM_ENV" ]; then
    CLOUDFLARE_TUNNEL_TOKEN="$CLOUDFLARE_TUNNEL_TOKEN_FROM_ENV"
  fi
fi

# Màu sắc hiển thị
C_RESET='\033[0m'
C_BOLD='\033[1m'
C_GREEN='\033[32m'
C_BLUE='\033[34m'
C_CYAN='\033[36m'
C_YELLOW='\033[33m'
C_RED='\033[31m'

print_header() {
  echo -e "${C_CYAN}======================================================================${C_RESET}"
  echo -e "${C_BOLD}${C_GREEN}              FINORA / TÍCH SẢN — BUILD TOOLKIT                       ${C_RESET}"
  echo -e "${C_CYAN}======================================================================${C_RESET}"
  echo ""
}

print_help() {
  echo "Cách sử dụng:"
  echo "  ./build.sh [chế_độ] [tùy_chọn]"
  echo "  sh build.sh [chế_độ] [tùy_chọn]"
  echo ""
  echo "Các chế độ [chế_độ]:"
  echo "  app, android, apk      : Chỉ build ứng dụng Android (.APK)"
  echo "  web, docker            : Chỉ build & chạy bản Web trên Docker"
  echo "  all, both              : Build cả Android App (.APK) và Web Docker"
  echo "  dist, frontend         : Chỉ biên dịch mã nguồn Web ra thư mục dist/"
  echo "  (không truyền tham số) : Hiển thị menu tương tác để lựa chọn"
  echo ""
  echo "Tùy chọn [tùy_chọn]:"
  echo "  --pull                 : Tự động kéo mã nguồn mới nhất từ Git trước khi build"
  echo "  --no-pull              : Bỏ qua bước git pull (mặc định nếu không chỉ định)"
  echo "  -h, --help             : Hiển thị hướng dẫn này"
  echo ""
  echo "Ví dụ:"
  echo "  sh build.sh app        # Build ngay file APK cho điện thoại Android"
  echo "  sh build.sh web        # Build và khởi chạy Docker container Web"
  echo "  sh build.sh all        # Build cả APK và Docker"
  echo "  sh build.sh            # Mở menu tương tác chọn 1, 2, 3 hoặc 4"
  echo ""
}

# 1. PHÁT HIỆN PACKAGE MANAGER (Ưu tiên pnpm -> npm)
detect_package_manager() {
  if command -v pnpm >/dev/null 2>&1; then
    PKG_MGR="pnpm"
    RUN_CMD="pnpm"
    EXEC_CMD="pnpm exec"
  elif command -v npm >/dev/null 2>&1; then
    PKG_MGR="npm"
    RUN_CMD="npm run"
    EXEC_CMD="npx"
  else
    echo -e "${C_RED}[LỖI] Không tìm thấy pnpm hoặc npm trên máy! Vui lòng cài đặt Node.js & pnpm/npm.${C_RESET}"
    exit 1
  fi
}

# 2. CẤU HÌNH MÔI TRƯỜNG ANDROID SDK & JAVA
setup_android_env() {
  # Đọc từ android/local.properties nếu có
  if [ -f "android/local.properties" ]; then
    LOCAL_SDK=$(grep -E '^\s*sdk\.dir' android/local.properties | cut -d'=' -f2 | tr -d ' \r\n')
    if [ -n "$LOCAL_SDK" ] && [ -d "$LOCAL_SDK" ]; then
      export ANDROID_HOME="$LOCAL_SDK"
      export ANDROID_SDK_ROOT="$LOCAL_SDK"
    fi
  fi

  # Fallback kiểm tra các đường dẫn phổ biến nếu chưa có ANDROID_HOME
  if [ -z "$ANDROID_HOME" ]; then
    if [ -d "$HOME/Android/Sdk" ]; then
      export ANDROID_HOME="$HOME/Android/Sdk"
      export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
    elif [ -d "/usr/lib/android-sdk" ]; then
      export ANDROID_HOME="/usr/lib/android-sdk"
      export ANDROID_SDK_ROOT="/usr/lib/android-sdk"
    fi
  fi

  if [ -n "$ANDROID_HOME" ]; then
    export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/tools"
  fi
}

# 3. KÉO CODE TỪ GIT (NẾU ĐƯỢC BẬT)
do_git_pull() {
  echo -e "${C_BLUE}>>> [Git] Đang kiểm tra mã nguồn...${C_RESET}"
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    BRANCH_NAME=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")
    echo "    Branch hiện tại: $BRANCH_NAME"
    if ! git diff-index --quiet HEAD -- 2>/dev/null; then
      echo -e "${C_YELLOW}    [Thông tin] Tạm cất (stash) thay đổi cục bộ trước khi kéo code mới...${C_RESET}"
      git stash push -m "build-sh-auto-stash-$(date +%s)" || true
    fi
    git pull origin "$BRANCH_NAME" || {
      echo -e "${C_YELLOW}    [Cảnh báo] git pull không thành công. Tiếp tục build với mã nguồn hiện tại.${C_RESET}"
    }
  else
    echo "    [Thông tin] Không tìm thấy Git repository, tiếp tục build thư mục hiện tại."
  fi
}

# 4. BIÊN DỊCH BẢN WEB FRONTEND RA THƯ MỤC DIST/
build_web_dist() {
  echo ""
  echo -e "${C_BLUE}>>> Đang biên dịch Web Frontend (Vite build)...${C_RESET}"
  detect_package_manager
  $RUN_CMD build
  echo -e "${C_GREEN}✓ Web frontend đã được build thành công vào thư mục dist/${C_RESET}"
  echo -e "${C_CYAN}Để mở bản vừa build trên PC: pnpm preview -- --port 4173${C_RESET}"
}

# 5. BIÊN DỊCH ANDROID APP (APK)
build_android_apk() {
  local FLAVOR="${1:-debug}"
  echo ""
  echo -e "${C_BLUE}>>> Đang tiến hành build ứng dụng Android (.APK) - Flavor: $FLAVOR...${C_RESET}"
  detect_package_manager
  setup_android_env

  # Kiểm tra Java
  if ! command -v java >/dev/null 2>&1; then
    echo -e "${C_RED}[LỖI] Không tìm thấy Java Runtime (java / javac).${C_RESET}"
    echo "Vui lòng cài đặt OpenJDK (ví dụ: sudo apt install openjdk-17-jdk) để biên dịch Android App."
    exit 1
  fi

  if [ ! -f "./android/gradlew" ]; then
    echo -e "${C_RED}[LỖI] Không tìm thấy thư mục android hoặc file ./android/gradlew.${C_RESET}"
    exit 1
  fi

  mkdir -p public/downloads

  echo "    [1/3] Biên dịch Web assets..."
  $RUN_CMD build

  # Loại bỏ file .apk trong dist và dọn sạch assets cũ trước khi sync để không dính cache
  rm -f dist/downloads/*.apk
  rm -rf android/app/src/main/assets/public

  echo "    [2/3] Đồng bộ Capacitor Android assets..."
  $EXEC_CMD cap sync android

  # Dọn dẹp lại sau khi sync để đảm bảo APK không chứa file APK nào bên trong assets
  rm -f android/app/src/main/assets/public/downloads/*.apk

  # Xóa sạch APK output cũ để tránh Gradle trả lại file cũ
  rm -f android/app/build/outputs/apk/debug/*.apk
  rm -f android/app/build/outputs/apk/release/*.apk

  # Đọc versionName động từ android/app/build.gradle
  BUILD_VERSION=$(grep -E '^\s*versionName' android/app/build.gradle | cut -d'"' -f2 | tr -d ' \r\n')
  BUILD_VERSION="${BUILD_VERSION:-1.0.2}"

  chmod +x ./android/gradlew
  if [ "$FLAVOR" = "release" ]; then
    echo "    [3/3] Chạy Gradle clean assembleRelease để đóng gói APK Release mới nhất..."
    ./android/gradlew -p android clean assembleRelease
    APK_SOURCE="android/app/build/outputs/apk/release/app-release.apk"
  else
    echo "    [3/3] Chạy Gradle clean assembleDebug để đóng gói APK Debug mới nhất..."
    ./android/gradlew -p android clean assembleDebug
    APK_SOURCE="android/app/build/outputs/apk/debug/app-debug.apk"
  fi

  APK_TARGET="public/downloads/finora-latest.apk"

  if [ -f "$APK_SOURCE" ]; then
    cp -f "$APK_SOURCE" "$APK_TARGET"
    mkdir -p dist/downloads
    cp -f "$APK_SOURCE" "dist/downloads/finora-latest.apk"

    # Tự động tính toán dung lượng MB chính xác và cập nhật apk-info.json cho Landing Page
    APK_BYTES=$(wc -c < "$APK_TARGET" | tr -d ' ')
    APK_MB=$(node -e "console.log(($APK_BYTES / (1024 * 1024)).toFixed(1) + ' MB')")
    cat <<EOF > public/downloads/apk-info.json
{
  "version": "$BUILD_VERSION",
  "sizeBytes": $APK_BYTES,
  "sizeMb": "$APK_MB",
  "buildType": "$FLAVOR",
  "fileName": "Finora-TichSan.apk",
  "updatedAt": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
}
EOF
    cp -f public/downloads/apk-info.json dist/downloads/apk-info.json

    # Nếu container finora-app hoặc finora-landing đang chạy, đồng bộ ngay file APK và info mới vào container
    if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^finora-app$"; then
      docker cp "$APK_TARGET" finora-app:/usr/share/nginx/html/downloads/finora-latest.apk 2>/dev/null || true
      docker cp "public/downloads/apk-info.json" finora-app:/usr/share/nginx/html/downloads/apk-info.json 2>/dev/null || true
    fi
    if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^finora-landing$"; then
      docker cp "$APK_TARGET" finora-landing:/usr/share/nginx/html/downloads/finora-latest.apk 2>/dev/null || true
      docker cp "public/downloads/apk-info.json" finora-landing:/usr/share/nginx/html/downloads/apk-info.json 2>/dev/null || true
    fi

    APK_SIZE=$(ls -lh "$APK_TARGET" | awk '{print $5}')
    echo ""
    echo -e "${C_GREEN}======================================================================${C_RESET}"
    echo -e "${C_GREEN}✓ BUILD ANDROID APK THÀNH CÔNG!${C_RESET}"
    echo -e "${C_GREEN}======================================================================${C_RESET}"
    echo -e "  • File APK hoàn tất : ${C_BOLD}$APK_TARGET${C_RESET}"
    echo -e "  • Dung lượng thực tế: ${C_BOLD}$APK_MB ($APK_SIZE)${C_RESET}"
    echo -e "  • Metadata info     : public/downloads/apk-info.json"
    echo -e "  • File gốc Gradle   : $APK_SOURCE"
    echo -e "  • Lệnh cài nhanh ADB: ${C_CYAN}adb install -r $APK_TARGET${C_RESET}"
    echo -e "${C_GREEN}======================================================================${C_RESET}"
  else
    echo -e "${C_RED}[LỖI] Không tìm thấy file APK đầu ra tại $APK_SOURCE!${C_RESET}"
    exit 1
  fi
}

# 6. BIÊN DỊCH VÀ KHỞI CHẠY WEB DOCKER
build_and_run_docker() {
  echo ""
  echo -e "${C_BLUE}>>> Kiểm tra môi trường Docker daemon...${C_RESET}"
  if ! command -v docker >/dev/null 2>&1; then
    echo -e "${C_RED}[LỖI] Docker chưa được cài đặt trên hệ thống!${C_RESET}"
    echo "Vui lòng cài đặt Docker: https://docs.docker.com/engine/install/"
    exit 1
  fi

  # Do not run `docker compose down` here. A separately managed cloudflared
  # container is attached to finora_default to reach the app by service name.
  # `down` removes that network and leaves the tunnel container disconnected
  # until it is manually reattached/restarted. `compose up` can replace the
  # Finora services in place while preserving the shared network.
  if ! command -v docker-compose >/dev/null 2>&1 && ! docker compose version >/dev/null 2>&1; then
    docker stop finora-app 2>/dev/null || true
    docker rm finora-app 2>/dev/null || true
  fi

  echo -e "${C_BLUE}>>> Tiến hành Build Docker Image và Khởi chạy Container Web...${C_RESET}"
  if command -v docker-compose >/dev/null 2>&1; then
    docker-compose build --no-cache
    docker-compose up -d
  elif docker compose version >/dev/null 2>&1; then
    docker compose build --no-cache
    docker compose up -d
  else
    echo "    Đang build image finora-app (no-cache)..."
    docker build --no-cache -t finora-app .
    echo "    Đang chạy container finora-app trên 3 cổng riêng biệt: 7000 (App), 7001 (Landing), 7002 (Auth)..."
    docker run -d --name finora-app -p 7000:7000 -p 7001:7001 -p 7002:7002 --restart unless-stopped finora-app
  fi

  # Tìm và giữ tunnel có sẵn trên mạng Finora, kể cả container do Compose tự đặt tên.
  TUNNEL_CONTAINER=""
  if docker container inspect cloudflared >/dev/null 2>&1; then
    TUNNEL_IMAGE=$(docker inspect -f '{{.Config.Image}}' cloudflared 2>/dev/null || true)
    case "$TUNNEL_IMAGE" in cloudflare/cloudflared*) TUNNEL_CONTAINER="cloudflared" ;; esac
  fi
  if [ -z "$TUNNEL_CONTAINER" ]; then
    while IFS= read -r candidate; do
      [ -n "$candidate" ] || continue
      candidate_image=$(docker inspect -f '{{.Config.Image}}' "$candidate" 2>/dev/null || true)
      case "$candidate_image" in
        cloudflare/cloudflared*) TUNNEL_CONTAINER="$candidate"; break ;;
      esac
    done < <(docker ps -a --format '{{.Names}}' 2>/dev/null || true)
  fi

  if [ -n "$TUNNEL_CONTAINER" ]; then
    echo -e "${C_BLUE}>>> Kiểm tra Cloudflare Tunnel...${C_RESET}"
    if ! docker inspect -f '{{.State.Running}}' "$TUNNEL_CONTAINER" | grep -q true; then
      docker start "$TUNNEL_CONTAINER" >/dev/null
    fi
    if ! docker inspect -f '{{json .NetworkSettings.Networks}}' "$TUNNEL_CONTAINER" | grep -q 'finora_default'; then
      docker network connect finora_default "$TUNNEL_CONTAINER"
    fi
    echo -e "${C_GREEN}✓ Tunnel $TUNNEL_CONTAINER đang chạy và đã nối vào mạng finora_default.${C_RESET}"
  elif [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
    echo -e "${C_BLUE}>>> Chưa có Cloudflare Tunnel trên mạng Finora, đang tạo tunnel...${C_RESET}"
    docker run -d --name cloudflared --network finora_default --restart unless-stopped \
      cloudflare/cloudflared:latest tunnel --no-autoupdate run --token "$CLOUDFLARE_TUNNEL_TOKEN" >/dev/null
    TUNNEL_CONTAINER="cloudflared"
  else
    echo -e "${C_YELLOW}[Thông tin] Chưa có tunnel trên mạng Finora và chưa cấu hình CLOUDFLARE_TUNNEL_TOKEN; bỏ qua tunnel.${C_RESET}"
  fi

  if [ -n "$TUNNEL_CONTAINER" ]; then
    TUNNEL_LOGS=$(docker logs --tail 300 "$TUNNEL_CONTAINER" 2>&1 || true)
    LAST_REGISTERED_LINE=$(printf '%s\n' "$TUNNEL_LOGS" | grep -n 'Registered tunnel connection' | tail -1 | cut -d: -f1 || true)
    LAST_INVALID_LINE=$(printf '%s\n' "$TUNNEL_LOGS" | grep -n 'Unauthorized: Invalid tunnel secret' | tail -1 | cut -d: -f1 || true)
    if [ -n "$LAST_INVALID_LINE" ] && { [ -z "$LAST_REGISTERED_LINE" ] || [ "$LAST_INVALID_LINE" -gt "$LAST_REGISTERED_LINE" ]; }; then
      if [ -z "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
        echo -e "${C_RED}[LỖI] Tunnel hiện tại bị Cloudflare từ chối (Invalid tunnel secret) và CLOUDFLARE_TUNNEL_TOKEN chưa cấu hình.${C_RESET}"
        exit 1
      fi
      echo -e "${C_YELLOW}[Cảnh báo] Cloudflare từ chối secret của tunnel hiện tại; đang tạo lại bằng token trong môi trường deploy.${C_RESET}"
      docker rm -f "$TUNNEL_CONTAINER" >/dev/null
      TUNNEL_CONTAINER="finora-cloudflared"
      docker rm -f "$TUNNEL_CONTAINER" >/dev/null 2>&1 || true
      docker run -d --name "$TUNNEL_CONTAINER" --network finora_default --restart unless-stopped \
        cloudflare/cloudflared:latest tunnel --no-autoupdate run --token "$CLOUDFLARE_TUNNEL_TOKEN" >/dev/null
    fi

    # Chờ cloudflared xác nhận đã đăng ký ít nhất một kết nối edge trước khi báo deploy xong.
    TUNNEL_CONNECTED=false
    for attempt in $(seq 1 20); do
      if docker logs --tail 200 "$TUNNEL_CONTAINER" 2>&1 | grep -q 'Registered tunnel connection'; then
        TUNNEL_CONNECTED=true
        break
      fi
      if ! docker inspect -f '{{.State.Running}}' "$TUNNEL_CONTAINER" 2>/dev/null | grep -q true; then
        break
      fi
      sleep 1
    done
    if [ "$TUNNEL_CONNECTED" = true ]; then
      echo -e "${C_GREEN}✓ Cloudflare Tunnel đã đăng ký kết nối tới edge.${C_RESET}"
    else
      echo -e "${C_RED}[LỖI] Container cloudflared chưa xác nhận kết nối Cloudflare. Nhật ký gần nhất:${C_RESET}"
      docker logs --tail 30 "$TUNNEL_CONTAINER" 2>&1 || true
      exit 1
    fi
  else
    echo -e "${C_YELLOW}[Thông tin] Chưa cấu hình CLOUDFLARE_TUNNEL_TOKEN; bỏ qua kết nối tunnel.${C_RESET}"
  fi

  echo ""
  echo -e "${C_GREEN}======================================================================${C_RESET}"
  echo -e "${C_GREEN}    TRIỂN KHAI CÁC DỊCH VỤ DOCKER HOÀN TẤT (4 CONTAINER RIÊNG BIỆT)!   ${C_RESET}"
  echo -e "${C_GREEN}======================================================================${C_RESET}"
  echo "  1. finora-app     : http://localhost:7000 (Internal 80) -> app.tichsan.site"
  echo "  2. finora-landing : http://localhost:7001 (Internal 80) -> tichsan.site & www"
  echo "  3. finora-auth    : http://localhost:7002 (Internal 80) -> auth.tichsan.site"
  echo "  4. finora-api     : http://localhost:7003 (Backend API) -> api.tichsan.site"
  if [ -f "public/downloads/finora-latest.apk" ]; then
    echo "  • Tải APK Android : http://localhost:7001/downloads/finora-latest.apk"
  fi
  echo "  • Kiểm tra danh sách: docker ps -f name=finora-"
  echo "  • Xem logs API      : docker logs -f finora-api"
  echo "  • Xem logs Web App  : docker logs -f finora-app"
  echo -e "${C_GREEN}======================================================================${C_RESET}"
}

# --- XỬ LÝ THAM SỐ ĐẦU VÀO ---
DO_PULL=false
TARGET_MODE=""

for arg in "$@"; do
  case "$arg" in
    app|android|apk)
      TARGET_MODE="app"
      ;;
    release|app-release)
      TARGET_MODE="release"
      ;;
    web|docker)
      TARGET_MODE="web"
      ;;
    all|both)
      TARGET_MODE="all"
      ;;
    dist|frontend)
      TARGET_MODE="dist"
      ;;
    --pull)
      DO_PULL=true
      ;;
    --no-pull)
      DO_PULL=false
      ;;
    -h|--help)
      print_header
      print_help
      exit 0
      ;;
    *)
      echo -e "${C_RED}[LỖI] Tham số không hợp lệ: $arg${C_RESET}"
      print_help
      exit 1
      ;;
  esac
done

print_header

# Nếu không truyền chế độ nào và đang chạy ở terminal tương tác -> Hiển thị menu
if [ -z "$TARGET_MODE" ]; then
  if [ -t 0 ]; then
    echo -e "${C_BOLD}Vui lòng chọn mục tiêu muốn build:${C_RESET}"
    echo "  [1] Build Android App (.APK)"
    echo "  [2] Build & Khởi chạy Web (Docker Container)"
    echo "  [3] Build cả hai (Android App + Web Docker) [Mặc định]"
    echo "  [4] Chỉ build Web Frontend tĩnh (pnpm build -> dist/)"
    echo "  [0] Thoát"
    echo ""
    read -r -p "Nhập lựa chọn của bạn [1-4] (Mặc định: 3): " USER_CHOICE
    USER_CHOICE="${USER_CHOICE:-3}"

    case "$USER_CHOICE" in
      1) TARGET_MODE="app" ;;
      2) TARGET_MODE="web" ;;
      3) TARGET_MODE="all" ;;
      4) TARGET_MODE="dist" ;;
      0) echo "Đã hủy bỏ."; exit 0 ;;
      *) echo -e "${C_RED}Lựa chọn không hợp lệ.${C_RESET}"; exit 1 ;;
    esac
  else
    # Môi trường non-interactive (CI/CD hoặc script gọi) mặc định build cả hai
    TARGET_MODE="all"
  fi
fi

# Thực hiện pull nếu được yêu cầu
if [ "$DO_PULL" = true ]; then
  do_git_pull
fi

# Thực thi theo chế độ đã chọn
case "$TARGET_MODE" in
  app)
    echo -e "${C_CYAN}>>> Chế độ: CHỈ BUILD ANDROID APP (.APK DEBUG)${C_RESET}"
    build_android_apk "debug"
    ;;
  release)
    echo -e "${C_CYAN}>>> Chế độ: CHỈ BUILD ANDROID APP (.APK RELEASE TỐI ƯU DUNG LƯỢNG)${C_RESET}"
    build_android_apk "release"
    ;;
  web)
    echo -e "${C_CYAN}>>> Chế độ: CHỈ BUILD & CHẠY WEB DOCKER${C_RESET}"
    build_and_run_docker
    ;;
  all)
    echo -e "${C_CYAN}>>> Chế độ: BUILD TẤT CẢ (ANDROID APP + WEB DOCKER)${C_RESET}"
    build_android_apk
    build_and_run_docker
    ;;
  dist)
    echo -e "${C_CYAN}>>> Chế độ: CHỈ BUILD BẢN WEB TĨNH (DIST)${C_RESET}"
    build_web_dist
    ;;
esac

echo ""
