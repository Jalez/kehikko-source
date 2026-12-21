Feature: Source doors

  @UC-SOURCE-11
  Scenario: an agent asks what is shown
    When an agent asks what is shown
    Then the response includes actual line numbers

  @UC-SOURCE-12
  Scenario: an agent asks for a withheld file
    When an agent asks for a withheld file
    Then the viewer refuses disclosure
