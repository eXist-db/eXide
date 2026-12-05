const indexPage = 'http://localhost:8080/exist/apps/eXide/index.html'
const loginPage = 'http://localhost:8080/exist/apps/eXide/login.html'

describe('with guest=yes (default)', function() {
    before(function () {
        cy.setConf(true, true);
    })

    describe('as guest user', function() {
        it('login page should redirect guest to index.html', function() {
            cy.visit('/eXide/login.html')
            cy.url().should('eq', indexPage)
        })

        it('index page should show editor', function () {
            cy.visit('/eXide/index.html')
            cy.url().should('eq', indexPage)
        })
    })

    describe('as admin user', function() {
        it('login page should redirect admin to index.html', function() {
            cy.loginXHR('admin', '')
            cy.visit('/eXide/login.html')
            cy.url().should('eq', indexPage)
        })

        it('index page should show editor', function () {
            cy.loginXHR('admin', '')
            cy.visit('/eXide/index.html')
            cy.url().should('eq', indexPage)
        })

        it('reload after logout still shows editor', function () {
            cy.loginXHR('guest', 'guest')
            cy.visit('/eXide/index.html')
            cy.url().should('eq', indexPage)
        })
    })
})

// That guest can open the editor (guest="yes") does not let guest run code
// on the server: execute-query="yes" means users who are logged in.
describe('query execution with the default configuration', function () {
    const run = () => cy.request({
        method: 'POST',
        url: '/eXide/execute',
        form: true,
        body: { qu: '1 + 1', output: 'adaptive' },
        failOnStatusCode: false
    })

    it('refuses a query of guest', function () {
        cy.setConf(true, true)
        Cypress.session.clearAllSavedSessions()
        cy.clearCookies()
        run().then((res) => {
            expect(res.status).not.to.eq(200)
            expect(String(res.body)).not.to.contain('hits=')
        })
    })

    it('runs a query of a user who is logged in', function () {
        cy.loginXHR('admin', '')
        run().then((res) => {
            expect(res.status).to.eq(200)
            expect(res.body).to.contain('hits="1"')
        })
    })
})

describe('with guest=no', function() {
    before(function () {
        cy.setConf(true, false);
    })
    after(function () {
        cy.setConf(true, true);
    })

    describe('as guest', function() {
        before(function () { cy.loginXHR('guest', 'guest') })
        it('login page should show', function() {
            cy.visit('/eXide/login.html')
            // cy.reload(true)
            cy.url().should('eq', loginPage)
        })

        it('index page should redirect to login', function () {
            cy.visit('/eXide/index.html')
            cy.url().should('eq', loginPage)
        })
    })

    describe('as admin', function() {    
        it('login page should redirect admin to index.html', function() {
            cy.loginXHR('admin', '')
            cy.visit('/eXide/login.html')
            cy.url().should('eq', indexPage)
        })

        it('index page should show editor', function () {
            cy.loginXHR('admin', '')
            cy.visit('/eXide/index.html')
            cy.url().should('eq', indexPage)
        })
    })
})

describe('login using form', function () {
    before(function () {
        cy.setConf(true, false);
    })
    beforeEach(function () {
        cy.loginXHR('guest', 'guest')
    })
    after(function () {
        cy.setConf(true, true);
        cy.loginXHR('guest', 'guest')
    })

    it('login page should show', function() {
        cy.visit('/eXide/login.html')
        cy.url().should('eq', loginPage)
    })

    describe('with valid admin credentials', function () {
        it('should login in', function() {
            cy.session(['form', 'admin', ''], () => {
                cy.visit('/eXide/login.html')
                cy.get('[name=user]').type('admin')
                // this will throw an error as .type cannot handle an empty string
                // cy.get('[name=password]').type('')
                cy.get('[type=submit]').click()
                cy.url().should('eq', indexPage)
            })
        })
    })
    describe('with invalid admin credentials', function () {
        it('should not allow access', function() {
            cy.session(['form', 'admin', 'nimda'], () => {
                cy.visit('/eXide/login.html')
                cy.get('[name=user]').type('admin')
                // this will throw an error as .type cannot handle an empty string
                cy.get('[name=password]').type('nimda')
                cy.get('[type=submit]').click()
                cy.url().should('eq', loginPage)
            })
        })
    })
    describe('with valid guest credentials', function () {
        it('should still not allow guest', function() {
            cy.session(['form', 'guest', 'guest'], () => {
                cy.visit('/eXide/login.html')
                cy.get('[name=user]').type('guest')
                // this will throw an error as .type cannot handle an empty string
                cy.get('[name=password]').type('guest')
                cy.get('[type=submit]').click()
                cy.url().should('eq', loginPage)
            })
        })
    })

})
