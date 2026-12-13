import type { IAuthorizedCommand } from '../../../src/application/aspects/RoleAuthorizationUseCaseDecorator';
import { ForbiddenError } from '../../../src/domain/errors';
import { AspectsTestAPI } from '../../support/builders/AspectsTestAPI';
import { AspectMother } from '../../support/mothers/AspectMother';

describe('RoleAuthorizationUseCaseDecorator (AOP security with bounded generics)', () => {
  it('should_delegate_to_inner_use_case_when_actor_role_is_permitted', async () => {
    // Arrange
    const api = new AspectsTestAPI<IAuthorizedCommand, string>()
      .givenInnerSucceedsWith('level-saved')
      .givenRoleProtectedUseCase(AspectMother.adminOnlyPolicy());

    // Act
    await api.whenExecutedWith(AspectMother.authorizedCommand('admin'));

    // Assert
    api.thenOutputShouldBe('level-saved').thenInnerShouldHaveBeenCalledTimes(1);
  });

  it('should_reject_with_forbidden_without_calling_inner_when_actor_role_is_denied', async () => {
    // Arrange
    const api = new AspectsTestAPI<IAuthorizedCommand, string>()
      .givenInnerSucceedsWith('level-saved')
      .givenRoleProtectedUseCase(AspectMother.adminOnlyPolicy());

    // Act
    await api.whenExecutedWith(AspectMother.authorizedCommand('player'));

    // Assert
    api.thenItShouldFailWith(ForbiddenError).thenInnerShouldNotHaveBeenCalled();
  });

  it('should_fail_safe_on_construction_when_role_policy_is_empty', () => {
    // Arrange & Act
    const api = new AspectsTestAPI<IAuthorizedCommand, string>()
      .givenInnerSucceedsWith('never')
      .givenRoleProtectedUseCase(AspectMother.emptyRolePolicy());

    // Assert
    api.thenItShouldFailWith(RangeError);
  });
});
