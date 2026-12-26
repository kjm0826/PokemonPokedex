# 포켓몬 도감 PWA

## 기능
- 한글 이름 / 영문 이름 / 전국도감 번호 검색
- 공식 일러스트 이미지, 상세 정보, 타입, 키, 몸무게, 특성 표시
- 검색 결과 무한 스크롤
- 한글 이름 인덱스 브라우저 캐시
- PWA 설치 및 정적 파일 오프라인 캐시

## 데이터 API
- PokéAPI: https://pokeapi.co/api/v2/
- 한국어 이름 CSV: https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv
  - `local_language_id = 3`인 행을 한국어 이름으로 사용합니다.
- 이미지: https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/

## 실행
정적 웹 호스팅에 프로젝트 파일 전체를 업로드하면 됩니다. PWA 설치 및 Service Worker는 HTTPS 환경(또는 localhost)에서 동작합니다.

### GitHub Pages
1. 저장소에 파일 업로드
2. Settings → Pages → Deploy from a branch
3. Branch: `main`, Folder: `/ (root)` 선택 후 Save
4. 배포된 HTTPS 주소 접속
5. Android Chrome 메뉴 → 홈 화면에 추가

첫 실행 시 한글 이름 CSV와 포켓몬 목록을 받아 브라우저에 저장합니다. 이후에는 한글 이름 인덱스를 로컬 캐시에서 읽습니다. 포켓몬 상세 정보와 이미지는 PokéAPI 및 공식 일러스트 저장소에서 가져옵니다.
