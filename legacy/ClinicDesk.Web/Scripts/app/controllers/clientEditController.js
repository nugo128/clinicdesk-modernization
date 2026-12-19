// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
angular.module('clinicDesk').controller('ClientEditController', ['$scope', '$rootScope', '$routeParams', '$location', 'clientService',
    function ($scope, $rootScope, $routeParams, $location, clientService) {
        $scope.isNew = !$routeParams.id;
        $scope.client = { FullName: '', Phone: '', Email: '', DateOfBirth: '' };

        if (!$scope.isNew) {
            clientService.get($routeParams.id).then(function (res) {
                $scope.client = res.data;
                $scope.client.DateOfBirth = res.data.DateOfBirth ? res.data.DateOfBirth.substr(0, 10) : '';
            });
        }

        $scope.save = function () {
            var payload = angular.copy($scope.client);
            if (!payload.DateOfBirth) payload.DateOfBirth = null;
            var call = $scope.isNew ? clientService.create(payload) : clientService.update(payload);
            $('#saveBtn').prop('disabled', true).text('Saving...');
            call.then(function () {
                $rootScope.$broadcast('clients:changed');
                ClinicDesk.showAlert('success', 'Client saved.');
                $location.path('/clients');
            }, function (err) {
                $('#saveBtn').prop('disabled', false).text('Save');
                ClinicDesk.showAlert('danger', (err.data && err.data.Message) || 'Save failed.');
            });
        };
    }]);
