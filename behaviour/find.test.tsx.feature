Feature: Source find

  @UC-SOURCE-10
  Scenario: I search the file
    When I search the file
    Then matches are counted and navigable
