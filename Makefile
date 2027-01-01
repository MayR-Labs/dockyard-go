# Easy commands for working on Dockyard. `make` alone lists them.
# Those to try it by hand never touch your own Dockyard: they have data of their own in ~/dockyard-test
.DEFAULT_GOAL := help
.PHONY: help dockyard-dev dockyard-dev\:remove test test\:fresh test\:unique test\:list test\:clean check check\:app build

export DRY

help:
	@echo "Try it by hand"
	@echo "  make test           Open it from this folder, with the data in ~/dockyard-test"
	@echo "  make test:fresh     The same, but delete that data first, as if it were new"
	@echo "  make test:unique    With new data each time, in ~/dockyard-test-<ulid>"
	@echo "  make test:list      The test data there is, and how large it is"
	@echo "  make test:clean     Delete all test data"
	@echo "  ... NAME=laptop     With test or test:fresh: ~/dockyard-test-laptop, such as for a second computer"
	@echo "  ... DRY=1           With test:fresh or test:clean: only say what would be deleted"
	@echo "Install it beside your own Dockyard, as an app of its own"
	@echo "  make dockyard-dev         Dockyard Dev: its own app, icon, command and data. Yours isn't touched"
	@echo "  make dockyard-dev:remove  Delete it again, with its data. It asks first"
	@echo "Let it test itself"
	@echo "  make check          Types, the tests of the rules, and Go"
	@echo "  make check:app      The tests in the real app. Some minutes, and windows open and close"
	@echo "  make build          Write app/dist, which is committed"

test:
	@scripts/test.sh open "$(NAME)"
test\:fresh:
	@scripts/test.sh fresh "$(NAME)"
test\:unique:
	@scripts/test.sh unique
test\:list:
	@scripts/test.sh list
test\:clean:
	@scripts/test.sh clean

dockyard-dev:
	@scripts/dev.sh install
dockyard-dev\:remove:
	@scripts/dev.sh remove

check:
	cd app && npm run check && npm test
	test -z "$$(gofmt -l app/*.go cmd internal)"
	go vet ./... && go test ./...
	go vet -tags dev ./... && go test -tags dev ./internal/desktop
check\:app: build
	cd app && for t in test/e2e*.mjs; do echo "== $$t"; node "$$t" "$$(node -p 'require("electron")')" dist || exit 1; done
build:
	cd app && npm run build
