FROM python:3.13-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY deploy/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --only-binary=:all: -r /tmp/requirements.txt
COPY web/server.py web/index.html web/app.js web/style.css web/erp.html web/erp.js web/erp.css ./web/
COPY data/store_1/products.csv ./data/store_1/
COPY outputs/main/run_manifest.json outputs/main/simulated_discount_decisions.csv outputs/main/simulated_discount_policy_scorecard.csv outputs/main/simulated_discount_tlearner.joblib outputs/main/simulated_product_day.csv.gz ./outputs/main/
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 KAPANIN_WEB_HOST=0.0.0.0 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
USER 10001:10001
EXPOSE 8000
CMD ["python", "web/server.py"]
