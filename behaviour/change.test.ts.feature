Feature: Source change

  @UC-SOURCE-13
  Scenario: I open a commit missing locally
    When I open a commit missing locally
    Then the file comes from the forge

  @UC-SOURCE-14
  Scenario: I open a GitLab change
    When I open a GitLab change
    Then the viewer uses the merge request revisions
