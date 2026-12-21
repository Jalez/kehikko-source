Feature: Source render

  @UC-SOURCE-1
  Scenario: I point the canvas at a passage
    When I point the canvas at a passage
    Then the viewer reads the project-relative path

  @UC-SOURCE-2
  Scenario: I select a range
    When I select a range
    Then only its line is marked

  @UC-SOURCE-3
  Scenario: I open source code
    When I open source code
    Then recognized languages receive syntax highlighting

  @UC-SOURCE-4
  Scenario: I open a binary file
    When I open a binary file
    Then I see its size

  @UC-SOURCE-5
  Scenario: I retry after losing the server
    When I retry after losing the server
    Then the viewer reads again

  @UC-SOURCE-6
  Scenario: I pick a part without the pointed file
    When I pick a part without the pointed file
    Then the file stays visible
