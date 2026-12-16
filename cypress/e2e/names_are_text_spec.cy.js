/**
 * The names of documents and collections are chosen by whoever stores them, and
 * can contain markup. eXide has to show them as text everywhere: a name which
 * is parsed as HTML runs a script with the session of whoever sees it.
 */
describe('Names of documents and collections are shown as text', () => {
  // '=' stays unencoded in the name of the collection: eXide decodes paths with
  // decodeURI, which would leave %3D alone
  const collName = 'cypress-names <img src=x onerror=window.parsedName=1>'
  const collKey = '/db/cypress-names%20%3Cimg%20src=x%20onerror=window.parsedName=1%3E'
  const docName = 'doc <img src=x onerror=window.parsedName=2>.xml'
  const shortName = '<img src=x>.xml'

  const xquery = (query) => cy.request({
    method: 'POST',
    url: Cypress.config('baseUrl').replace(/\/apps$/, '/rest/db'),
    headers: { 'Content-Type': 'application/xml' },
    auth: { user: 'admin', pass: '' },
    body: `<query xmlns="http://exist.sourceforge.net/NS/exist"><text><![CDATA[${query}]]></text></query>`
  })
  const remove = `for $c in xmldb:get-child-collections("/db")
    where starts-with($c, "cypress-names") return xmldb:remove("/db/" || $c)`

  // an image with this source only exists when one of the names was parsed
  const expectNothingParsed = () => {
    cy.get('img[src="x"]').should('not.exist')
    cy.window().should('not.have.property', 'parsedName')
  }

  // open a document in the same way as the database manager does
  const openFromManager = (name) => {
    cy.window().then((win) =>
      win.fetch('modules/collections.xq?view=r&start=0&end=50&root=' + encodeURIComponent(collKey))
        .then((r) => r.json())
        .then((data) => {
          const item = data.items.find((i) => i.name === name)
          win.eXide.app.openSelectedDocument({ name: item.name, path: item.key, writable: true }, false)
        }))
    cy.get('#tabs a').filter((i, el) => el.title.startsWith(collKey)).should('have.length', 1)
  }

  before(() => {
    xquery(remove)
    xquery(`let $c := xmldb:create-collection("/db", "${collKey.substring(4)}")
      for $name in ('${docName}', '${shortName}')
      return xmldb:store($c, xmldb:encode($name), <plain/>)`)
  })

  after(() => {
    xquery(remove)
  })

  beforeEach(() => {
    cy.loginXHR('admin', '')
    cy.visit('/eXide/index.html', {
      onBeforeLoad(win) { win.localStorage.setItem('eXide.firstTime', '0') }
    })
    cy.get('div.ui-dialog div.ui-dialog-buttonset button').filter(':visible').click({ multiple: true, force: true })
  })

  it('in the menu', () => {
    openFromManager(shortName)
    cy.get('ul li[title="buffers"] ul a').filter((i, el) => el.title.startsWith(collKey))
      .should('have.length', 1).and('contain.text', shortName)
      .find('.shortcut').should('exist')
    expectNothingParsed()
  })

  it('when a document is stored', () => {
    openFromManager(docName)
    cy.window().then((win) => win.eXide.app.saveDocument())
    cy.contains('.ui-pnotify-text', 'stored.').should('have.text', docName + ' stored.')
    expectNothingParsed()
  })

  it('in the path of the database manager', () => {
    cy.get('#menu-file-manager').click({ force: true })
    cy.contains('.eXide-browse-resources [role=gridcell][col-id=name]', collName).dblclick()
    cy.get('.eXide-browse-breadcrumbs a').last().should('have.text', collName)
    expectNothingParsed()
    // and the path still leads back
    cy.get('.eXide-browse-breadcrumbs a').first().should('have.text', 'db').click()
    cy.contains('.eXide-browse-resources [role=gridcell][col-id=name]', collName).should('exist')
  })

  it('in messages from the server', () => {
    const message = 'You are not allowed to write to collection ' + collName
    cy.window().then((win) => {
      win.eXide.util.Dialog.warning('Delete Resource Error', message)
      win.eXide.util.error(message)
    })
    cy.get('#eXide-dialog-message-body').should('have.text', message)
    cy.contains('.ui-pnotify-text', 'not allowed').should('have.text', message)
    expectNothingParsed()
  })
})
