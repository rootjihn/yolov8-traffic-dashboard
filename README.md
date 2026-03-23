# YOLOv8 Traffic Project (도로 혼잡도 분석)

YOLOv8 객체 탐지 모델을 활용하여 도로 내 차량을 탐지하고,
차선별 혼잡도를 분석하여 웹 대시보드로 시각화한 프로젝트입니다.

---

## 프로젝트 개요

* 도로 영상 데이터를 기반으로 차량 객체 탐지 수행
* 차선 영역을 기준으로 차량 수를 계산하여 혼잡도 분석
* 분석 결과를 JSON 형태로 저장 후 웹에서 시각화

---

## 기술 스택

* Python
* YOLOv8 (Ultralytics)
* OpenCV
* NumPy
* HTML / CSS / JavaScript

---

## 프로젝트 구조

* **images/**
  → 결과 화면 스크린샷 저장

* **web/**
  → 대시보드 UI (HTML, CSS, JS)

* **main.ipynb**
  → YOLO 추론 및 데이터 처리

* **requirements.txt**
  → 실행 환경 패키지

* **.gitignore**
  → 불필요 파일 제외 설정


---

## 실행 방법

### 1. 웹 대시보드 실행

```bash
cd web
python3 -m http.server 8000
```

브라우저에서 접속

http://localhost:8000

---

### 2. Python 환경 세팅

```bash
python3 -m venv .venv
source .venv/bin/activate

pip install ultralytics==8.4.14 kagglehub opencv-python numpy pillow jupyter
```

---

### 3. 노트북 실행

```bash
jupyter notebook
```

main.ipynb 실행

---

## 📷 프로젝트 실행 화면

### 1. 전체 대시보드

![overview](./images/yolov8-traffic-dashboard-overview.png)

### 2. 차량 탐지 결과

![detect](./images/yolov8-traffic-dashboard-detect.png)

### 3. 혼잡도 그래프

![graph](./images/yolov8-traffic-dashboard-graph.png)

---

## 주요 기능

* YOLOv8 기반 차량 객체 탐지
* 차선 영역 기반 차량 수 카운팅
* 혼잡도 데이터(JSON) 생성
* 웹 대시보드를 통한 시각화

---

## 배운 점

* AI 모델을 실제 문제(교통 혼잡 분석)에 적용한 경험
* 객체 탐지 결과를 데이터로 가공하는 과정 이해
* 데이터 → 분석 → 시각화까지 전체 파이프라인 구축
* 프론트엔드와 분석 결과를 연결하는 경험

---

## 참고 사항

* 원본 데이터 및 모델 파일은 .gitignore로 관리됨
* notebook 재실행 시 별도의 데이터셋 필요
* 웹 대시보드는 public 폴더의 JSON 데이터를 기반으로 동작

---

## Contact

GitHub: [https://github.com/rootjihn/my-projects](https://github.com/rootjihn/my-projects)
