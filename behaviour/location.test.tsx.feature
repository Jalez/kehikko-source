Feature: Source location

  @UC-SOURCE-7
  Scenario: I follow a review location
    When I follow a review location
    Then the viewer opens the file at that commit

  @UC-SOURCE-8
  Scenario: I right-click a line in a change
    When I right-click a line in a change
    Then I can request a comment there

  @UC-SOURCE-9
  Scenario: the host declines my comment request
    When the host declines my comment request
    Then I see its reason
