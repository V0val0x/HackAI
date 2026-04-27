.PHONY: help bootstrap up down logs ps test test-backend test-frontend build-frontend

help:
	@echo "Available targets:"
	@echo "  make bootstrap      - install local dependencies for backend + frontend"
	@echo "  make up             - start full stack in Docker"
	@echo "  make down           - stop Docker stack"
	@echo "  make logs           - follow Docker logs"
	@echo "  make ps             - show Docker services"
	@echo "  make test           - run backend and frontend tests"
	@echo "  make test-backend   - run backend pytest suite"
	@echo "  make test-frontend  - run frontend Vitest suite"
	@echo "  make build-frontend - create production frontend bundle"

bootstrap:
	@./scripts/bootstrap.sh

up:
	@test -f .env || (echo "Missing .env — copy: cp .env.example .env and set at least POSTGRES_PASSWORD" >&2; exit 1)
	@docker compose up --build -d

down:
	@docker compose down

logs:
	@docker compose logs -f --tail=100

ps:
	@docker compose ps

test: test-backend test-frontend

test-backend:
	@python3 -m pip install -r "m2m-backend/requirements.txt" >/dev/null
	@python3 -m pytest "m2m-backend/tests" -v

test-frontend:
	@npm run test --prefix "frontend"

build-frontend:
	@npm run build --prefix "frontend"
