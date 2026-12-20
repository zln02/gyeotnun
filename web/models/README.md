# 기기에서 읽는 한국어 글자

[PP-OCRv5의 한국어 인식 모델](https://github.com/PaddlePaddle/PaddleOCR)과 [고정 버전의 ONNX 변환본 및 문자표](https://huggingface.co/monkt/paddleocr-onnx/tree/7b02d0a30a07ba2b92ad1ff5a8941ae2c633de65/languages/korean)를 사용한다. 파일명만 바꿨다. [별도 배포본](https://huggingface.co/Rheechan/paddleocr-v5-korean-onnx)과도 모델 바이트를 대조했다. 변환 모델은 외부에서 학습된 것으로 이 프로젝트가 학습한 모델이 아니다.

| 파일 | SHA-256 |
|---|---|
| korean-v5.onnx | `322f140154c820fcb83c3d24cfe42c9ec70dd1a1834163306a7338136e4f1eaa` |
| korean-v5.txt | `a88071c68c01707489baa79ebe0405b7beb5cca229f4fc94cc3ef992328802d7` |

- PaddlePaddle Authors · [Apache 2.0](paddleocr-license.txt)
- Microsoft · [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html) 1.23.2 · [MIT](onnxruntime-license.txt)

[빌드](../scripts/prepare-ocr.mjs) 시 두 파일의 해시를 확인하고 실행 파일과 라이선스를 정적 사이트에 복사한다. 문자표의 각 줄과 순서를 보존해야 한다. [워커](../src/korean-worker.mjs)는 모델 입력 높이 48과 출력 문자 수를 확인한다. 모델 파일의 라이선스를 팀의 소스와 이미지에 적용할 수는 없다.
