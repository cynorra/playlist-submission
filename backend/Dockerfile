FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.lock .
RUN pip install --no-cache-dir -r requirements.lock && useradd --create-home appuser && mkdir -p /app/staticfiles && chown -R appuser /app
COPY --chown=appuser:appuser . .
USER appuser
EXPOSE 8000
