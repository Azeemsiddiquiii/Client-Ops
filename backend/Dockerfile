FROM python:3.13-slim AS build
WORKDIR /build
COPY requirements.txt constraints.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt -c constraints.txt
# Group heavy dependencies into separate layers for slower registry uploads.
RUN cd /install/lib/python3.13/site-packages && \
    find . -type d -name __pycache__ -prune -exec rm -rf {} + && \
    mkdir /orm /driver /validation /testing && \
    mv sqlalchemy* alembic* greenlet* /orm/ && \
    mv psycopg* /driver/ && \
    mv pydantic* dns* /validation/ && \
    mv *pytest* pygments* /testing/
FROM python:3.13-slim
ARG VERSION=1.0.1
LABEL org.opencontainers.image.version=$VERSION
COPY --from=build /driver/ /usr/local/lib/python3.13/site-packages/
COPY --from=build /orm/ /usr/local/lib/python3.13/site-packages/
COPY --from=build /validation/ /usr/local/lib/python3.13/site-packages/
COPY --from=build /testing/ /usr/local/lib/python3.13/site-packages/
COPY --from=build /install /usr/local
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY . .
USER 10001
EXPOSE 8000
CMD ["uvicorn","main:app","--host","0.0.0.0","--port","8000"]
